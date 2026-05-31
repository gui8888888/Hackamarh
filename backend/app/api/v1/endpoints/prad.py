"""
Módulo de Gestão de PRAD (Planos de Recuperação de Áreas Degradadas).

Orquestra o ciclo de vida das áreas em recuperação. Este módulo é responsável por
receber a geometria traçada pelo usuário, validar regras de negócio espaciais 
(intersecção com APP/Reserva Legal) e delegar o monitoramento de biomassa (NDVI) 
para processamento assíncrono via satélite.
"""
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
    """
    Cria uma nova área de monitoramento de PRAD e engatilha o pipeline de análise espacial.
    """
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

    # HACK: Importação inline utilizada como solução provisória para evitar erros de 
    # dependência circular (Circular Import) comuns em arquiteturas MVC de MVPs.
    # Pós-MVP, a arquitetura deve evoluir para Injeção de Dependência ou Event-Driven.
    from app.services.alerta_service import sincronizar_status_imovel
    sincronizar_status_imovel(db, imovel)

    # Decisão Arquitetural: Delegação assíncrona.
    # O cálculo de NDVI consome APIs externas (ex: Sentinel/Planet) e é custoso (tempo e CPU).
    # O uso do Celery garante que a API responda rápido ao frontend, processando a imagem em background.
    from app.tasks.ndvi_calc import calcular_ndvi
    calcular_ndvi.delay(str(area.id))

    # Regra de Negócio: Valida automaticamente se a área recuperada realmente 
    # sobrepõe os polígonos oficiais de APP (Área de Preservação Permanente) ou RL (Reserva Legal).
    sobreposicao_app = _sobreposicao_postgis(db, geom_ewkt, imovel, "app")
    sobreposicao_rl = _sobreposicao_postgis(db, geom_ewkt, imovel, "rl")

    resp = AreaPradDetalheResponse.model_validate(area)
    resp.geom_geojson = wkb_to_geojson(area.geom)
    resp.sobreposicao_app = sobreposicao_app
    resp.sobreposicao_rl = sobreposicao_rl
    return resp


@router.get("/imoveis/{imovel_id}/prad", response_model=list[AreaPradDetalheResponse])
def listar_areas_prad(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """Lista todos os projetos de recuperação vinculados a um imóvel específico."""
    _get_imovel_or_404(db, imovel_id, current_user.id)
    areas = db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()
    result = []
    
    # TODO: Otimização de Serialização Geoespacial.
    # A conversão de WKB -> Shape -> Dict (__geo_interface__) -> JSON String -> Dict 
    # consome muitos ciclos de CPU do Python. Pós-MVP, utilizar ST_AsGeoJSON diretamente na 
    # consulta do SQLAlchemy para que o banco já devolva o dado formatado.
    for a in areas:
        resp = AreaPradDetalheResponse.model_validate(a)
        if a.geom is not None:
            from geoalchemy2.shape import to_shape
            import json
            resp.geom_geojson = json.loads(json.dumps(to_shape(a.geom).__geo_interface__))
        result.append(resp)
    return result


@router.get("/prad/{area_id}/ndvi", response_model=list[NdviRegistroResponse])
def historico_ndvi(
    area_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Fornece a série histórica do índice de vegetação (NDVI) para renderização
    de gráficos de evolução do plantio no dashboard do produtor.
    """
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
    """Consolida o status atual do PRAD para os cartões de resumo (cards) do frontend."""
    area = _get_area_or_404(db, area_id, current_user.id)
    
    # FIXME: Quebra de Idempotência HTTP.
    # Chamar `atualizar_semaforo` (que faz UPDATE no banco) dentro de uma rota GET viola
    # as diretrizes REST e pode causar mutações acidentais se houver retentativas de rede.
    # Para produção, o status do semáforo deve ser atualizado via CronJob/Celery Beat.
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
    """
    Decisão Arquitetural: Uso de Raw SQL via SQLAlchemy `text`.
    Bypassar o ORM para utilizar a função nativa `ST_Intersects` do PostGIS garante 
    performance submilisegundo e precisão cartográfica na validação da sobreposição.
    """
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