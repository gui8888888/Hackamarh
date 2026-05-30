import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from geoalchemy2.functions import ST_AsGeoJSON
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.usuario import Usuario
from app.schemas.imovel import (
    ImovelDetalheResponse,
    ImovelResponse,
    MapaCamadasResponse,
    VincularImovelRequest,
)
from app.services.car_service import buscar_imovel_car
from app.utils.geo import wkb_to_geojson

router = APIRouter(prefix="/imoveis", tags=["imoveis"])


@router.post("", response_model=ImovelResponse, status_code=status.HTTP_201_CREATED)
async def vincular_imovel(
    body: VincularImovelRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    if db.query(Imovel).filter(Imovel.codigo_car == body.codigo_car).first():
        raise HTTPException(status_code=400, detail="Código CAR já cadastrado")

    try:
        dados = await buscar_imovel_car(body.codigo_car)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível consultar o GeoServer CAR. Verifique o código e tente novamente.",
        )

    imovel = Imovel(
        usuario_id=current_user.id,
        codigo_car=dados["codigo_car"],
        nome=dados["nome"],
        municipio_ibge=dados["municipio_ibge"] or 1721000,
        area_total_ha=dados["area_total_ha"] or 0,
        geom_perimetro=f"SRID=4326;{dados['geom_perimetro']}",
        geom_app=f"SRID=4326;{dados['geom_app']}" if dados["geom_app"] else None,
        geom_reserva_legal=f"SRID=4326;{dados['geom_reserva_legal']}" if dados["geom_reserva_legal"] else None,
        status_regularizacao="irregular",
    )
    db.add(imovel)
    db.commit()
    db.refresh(imovel)
    return imovel


@router.get("", response_model=list[ImovelResponse])
def listar_imoveis(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    return db.query(Imovel).filter(Imovel.usuario_id == current_user.id).all()


@router.get("/{imovel_id}", response_model=ImovelDetalheResponse)
def detalhe_imovel(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)
    resp = ImovelDetalheResponse.model_validate(imovel)
    resp.geom_perimetro_geojson = wkb_to_geojson(imovel.geom_perimetro)
    resp.geom_app_geojson = wkb_to_geojson(imovel.geom_app)
    resp.geom_reserva_legal_geojson = wkb_to_geojson(imovel.geom_reserva_legal)
    return resp


@router.get("/{imovel_id}/mapa", response_model=MapaCamadasResponse)
def mapa_imovel(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)

    areas_prad = db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()
    prad_features = []
    for area in areas_prad:
        geojson = wkb_to_geojson(area.geom)
        if geojson:
            prad_features.append({
                "type": "Feature",
                "geometry": geojson,
                "properties": {
                    "id": str(area.id),
                    "nome": area.nome,
                    "tipo_area": area.tipo_area,
                    "status_semaforo": area.status_semaforo,
                    "ndvi_atual": float(area.ndvi_atual) if area.ndvi_atual else None,
                },
            })

    return MapaCamadasResponse(
        imovel_id=imovel_id,
        perimetro=wkb_to_geojson(imovel.geom_perimetro),
        app=wkb_to_geojson(imovel.geom_app),
        reserva_legal=wkb_to_geojson(imovel.geom_reserva_legal),
        areas_prad=prad_features,
    )


def _get_imovel_or_404(db: Session, imovel_id: uuid.UUID, usuario_id: uuid.UUID) -> Imovel:
    imovel = db.query(Imovel).filter(
        Imovel.id == imovel_id,
        Imovel.usuario_id == usuario_id,
    ).first()
    if not imovel:
        raise HTTPException(status_code=404, detail="Imóvel não encontrado")
    return imovel
