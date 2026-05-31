"""
Endpoints públicos e de alto volume para renderização de mapas.

Fornece camadas geográficas globais (não vinculadas a um tenant específico),
como o mapa de focos de calor (queimadas) da região. Otimizado para consumo 
frequente via polling pelo frontend.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.foco_calor import FocoCalor
from app.utils.geo import wkb_to_geojson

router = APIRouter(prefix="/mapa", tags=["mapa"])

# HACK: Cache local em memória (Stateful).
# Ideal apenas para o escopo do MVP rodando em um único worker (processo único do Uvicorn).
# Se a API for escalada para múltiplos workers (ex: Gunicorn) ou instâncias de contêineres, 
# cada réplica terá seu próprio cache dessincronizado, causando retornos inconsistentes.
# Pós-MVP, migrar para um cache distribuído (ex: Redis via biblioteca fastapi-cache).
_FOCOS_CACHE: dict = {"data": None, "validade": None}


@router.get("/focos-calor")
def focos_calor(db: Session = Depends(get_db)):
    """
    Retorna os focos de calor ativos na região para plotagem no mapa global.
    
    Decisão de Produto/UX: O limite de 48h foca a atenção em eventos "ativos" e urgentes.
    A limitação de 500 features (pontos) é uma proteção de infraestrutura: previne travamentos 
    no motor de renderização do navegador (DOM/WebGL) e limita a transferência de banda
    em dias de pico crítico de incêndios.
    """
    agora = datetime.now(timezone.utc)

    # Mecanismo de TTL (Time To Live) estático
    if _FOCOS_CACHE["validade"] and agora < _FOCOS_CACHE["validade"]:
        return _FOCOS_CACHE["data"]

    limite = agora - timedelta(hours=48)
    
    # TODO: Delegar processamento de GeoJSON ao PostGIS.
    # Assim como no domínio de Imóveis, usar a função `ST_AsGeoJSON(geom_ponto)` direto no SQL
    # removeria a necessidade de iterar sobre centenas de objetos SQLAlchemy carregados 
    # na RAM do Python, melhorando drasticamente o *throughput* deste endpoint.
    focos = (
        db.query(FocoCalor)
        .filter(FocoCalor.data_hora >= limite)
        .order_by(FocoCalor.data_hora.desc())
        .limit(500)
        .all()
    )

    features = []
    for f in focos:
        geom = wkb_to_geojson(f.geom_ponto)
        if not geom:
            continue
        features.append({
            "type": "Feature",
            "geometry": geom,
            "properties": {
                "id": f.id,
                "satelite": f.satelite,
                "data_hora": f.data_hora.isoformat() if f.data_hora else None,
            },
        })

    geojson = {"type": "FeatureCollection", "features": features}
    
    _FOCOS_CACHE["data"] = geojson
    _FOCOS_CACHE["validade"] = agora + timedelta(minutes=10)
    
    return geojson