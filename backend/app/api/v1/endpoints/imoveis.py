"""
Gestão do Domínio de Imóveis Rurais.

Atua como o núcleo (Core Domain) da aplicação. Agrega os dados do Cadastro 
Ambiental Rural (CAR) e serve de base para todo o monitoramento de conformidade 
(Alertas, PRADs e Licenças). Este módulo faz a ponte entre a representação textual
e a representação geoespacial (GeoJSON/WKB) para consumo do Frontend.
"""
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
from app.services.alerta_service import sincronizar_status_imovel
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
    """
    Vincula um Imóvel Rural ao usuário via integração com a base oficial do CAR.
    Delega a fonte da verdade (geometrias e áreas) para o serviço governamental,
    garantindo que o sistema interno tenha dados auditáveis e oficiais.
    """
    if db.query(Imovel).filter(Imovel.codigo_car == body.codigo_car).first():
        raise HTTPException(status_code=400, detail="Código CAR já cadastrado")

    # Tratamento de resiliência: O sistema governamental do SICAR/GeoServer tem 
    # histórico de instabilidade. O encapsulamento com try/except e o retorno 502 (Bad Gateway) 
    # deixam claro para o cliente que a falha é na dependência externa, não na nossa API.
    try:
        dados = await buscar_imovel_car(body.codigo_car)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível consultar o GeoServer CAR. Verifique o código e tente novamente.",
        )

    # HACK: Fallback de município cravado (1721000 - Palmas/TO).
    # Como o MVP foi modelado para a região de Tocantins, aplicamos esse default temporário 
    # caso o GeoServer não retorne o IBGE. Pós-MVP, implementar uma rotina de reverse geocoding
    # (ex: PostGIS ST_Contains) sobre a malha municipal do IBGE.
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

    try:
        from app.services.demo_seed_service import seed_imovel
        seed_imovel(db, imovel)
    except Exception:
        pass

    return imovel


@router.get("", response_model=list[ImovelResponse])
def listar_imoveis(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Retorna a listagem simples de imóveis para popular selects/menus de navegação.
    """
    return db.query(Imovel).filter(Imovel.usuario_id == current_user.id).all()


@router.get("/{imovel_id}", response_model=ImovelDetalheResponse)
def detalhe_imovel(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Retorna a visão unificada do imóvel, agregando os dados de geometria para o mapa inicial.
    """
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)
    
    # FIXME: Side-Effect em rota de leitura (Anti-pattern REST).
    # Recalcular o status do imóvel dentro de um GET impacta a latência e viola a idempotência.
    # Aceitável para a PoC/MVP, mas deve ser movido para uma arquitetura Event-Driven (RabbitMQ/Kafka)
    # ou triggado no momento em que as evidências/alertas são atualizados.
    sincronizar_status_imovel(db, imovel)  
    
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
    """
    Constrói as camadas (layers) prontas para renderização nas bibliotecas de mapa (ex: Leaflet/Mapbox).
    Estrutura os dados espaciais no formato GeoJSON FeatureCollection para delegar o trabalho de 
    apresentação visual unicamente ao Frontend.
    """
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)

    # TODO: Otimização de Processamento Espacial (PostGIS em vez de Python).
    # O módulo importa `ST_AsGeoJSON`, mas não o utiliza na query. Converter de WKB para GeoJSON 
    # utilizando processamento Python em um loop (wkb_to_geojson) onera a CPU da API.
    # Para produção, a query deve extrair o GeoJSON diretamente do banco de dados: 
    # ex: `db.query(AreaPrad.id, ST_AsGeoJSON(AreaPrad.geom).label('geojson')).filter(...)`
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
    """
    Validador centralizado de Tenant Isolation. Garante que o imóvel acessado pertence
    ao produtor autenticado (prevenção contra IDOR).
    """
    imovel = db.query(Imovel).filter(
        Imovel.id == imovel_id,
        Imovel.usuario_id == usuario_id,
    ).first()
    if not imovel:
        raise HTTPException(status_code=404, detail="Imóvel não encontrado")
    return imovel