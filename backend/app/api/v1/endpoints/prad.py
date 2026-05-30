import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.ndvi import NdviHistorico
from app.models.usuario import Usuario
from app.schemas.prad import (
    AreaPradDetalheResponse,
    AreaPradResponse,
    CriarAreaPradRequest,
    NdviRegistroResponse,
    StatusAreaResponse,
)
from app.services.ndvi_service import atualizar_semaforo
from app.utils.geo import geojson_to_ewkt, wkb_to_geojson

router = APIRouter(tags=["prad"])


@router.post("/imoveis/{imovel_id}/prad", response_model=AreaPradDetalheResponse, status_code=status.HTTP_201_CREATED)
def criar_area_prad(
    imovel_id: uuid.UUID,
    body: CriarAreaPradRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)

    if body.tipo_area not in ("app", "rl", "uso_restrito", "outra"):
        raise HTTPException(status_code=422, detail="tipo_area inválido")

    geom_ewkt = geojson_to_ewkt(body.geojson_geom)

    area = AreaPrad(
        imovel_id=imovel_id,
        nome=body.nome,
        tipo_area=body.tipo_area,
        area_ha=body.area_ha,
        geom=geom_ewkt,
        data_inicio_prad=body.data_inicio_prad,
        data_meta_final=body.data_meta_final,
        status_semaforo="vermelho",
    )
    db.add(area)
    db.commit()
    db.refresh(area)

    # Dispara cálculo NDVI real via Celery (assíncrono)
    from app.tasks.ndvi_calc import calcular_ndvi
    calcular_ndvi.delay(str(area.id))

    # Verifica sobreposição com APP e RL
    sobreposicao_app = _sobreposicao_postgis(db, geom_ewkt, imovel, "app")
    sobreposicao_rl = _sobreposicao_postgis(db, geom_ewkt, imovel, "rl")

    resp = AreaPradDetalheResponse.model_validate(area)
    resp.geom_geojson = wkb_to_geojson(area.geom)
    resp.sobreposicao_app = sobreposicao_app
    resp.sobreposicao_rl = sobreposicao_rl
    return resp


@router.get("/imoveis/{imovel_id}/prad", response_model=list[AreaPradResponse])
def listar_areas_prad(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    _get_imovel_or_404(db, imovel_id, current_user.id)
    return db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()


@router.get("/prad/{area_id}/ndvi", response_model=list[NdviRegistroResponse])
def historico_ndvi(
    area_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    area = _get_area_or_404(db, area_id, current_user.id)
    return (
        db.query(NdviHistorico)
        .filter(NdviHistorico.area_prad_id == area.id)
        .order_by(NdviHistorico.data_referencia)
        .all()
    )


@router.get("/prad/{area_id}/status", response_model=StatusAreaResponse)
def status_area(
    area_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    area = _get_area_or_404(db, area_id, current_user.id)
    atualizar_semaforo(db, area)

    alertas_ativos = (
        db.query(Alerta)
        .filter(Alerta.area_prad_id == area.id, Alerta.lido == False)
        .count()
    )

    dias_para_meta = None
    if area.data_meta_final:
        dias_para_meta = (area.data_meta_final - date.today()).days

    return StatusAreaResponse(
        area_prad_id=area.id,
        nome=area.nome,
        status_semaforo=area.status_semaforo,
        ndvi_atual=float(area.ndvi_atual) if area.ndvi_atual else None,
        alertas_ativos=alertas_ativos,
        dias_para_meta=dias_para_meta,
    )


def _get_imovel_or_404(db: Session, imovel_id: uuid.UUID, usuario_id: uuid.UUID) -> Imovel:
    imovel = db.query(Imovel).filter(
        Imovel.id == imovel_id,
        Imovel.usuario_id == usuario_id,
    ).first()
    if not imovel:
        raise HTTPException(status_code=404, detail="Imóvel não encontrado")
    return imovel


def _get_area_or_404(db: Session, area_id: uuid.UUID, usuario_id: uuid.UUID) -> AreaPrad:
    area = (
        db.query(AreaPrad)
        .join(Imovel)
        .filter(AreaPrad.id == area_id, Imovel.usuario_id == usuario_id)
        .first()
    )
    if not area:
        raise HTTPException(status_code=404, detail="Área PRAD não encontrada")
    return area


def _sobreposicao_postgis(db: Session, geom_ewkt: str, imovel: Imovel, tipo: str) -> bool:
    from sqlalchemy import text
    col = imovel.geom_app if tipo == "app" else imovel.geom_reserva_legal
    if col is None:
        return False
    try:
        resultado = db.execute(
            text("""
                SELECT ST_Intersects(
                    ST_GeomFromEWKT(:geom),
                    ST_GeomFromEWKB(:ref)
                )
            """),
            {"geom": geom_ewkt, "ref": col.data},
        ).scalar()
        return bool(resultado)
    except Exception:
        return False
