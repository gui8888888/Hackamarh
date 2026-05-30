"""
Endpoints públicos de mapa: focos de calor (GeoJSON) e proxy WMS com cache.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.foco_calor import FocoCalor
from app.utils.geo import wkb_to_geojson

router = APIRouter(prefix="/mapa", tags=["mapa"])

_FOCOS_CACHE: dict = {"data": None, "validade": None}


@router.get("/focos-calor")
def focos_calor(db: Session = Depends(get_db)):
    """Retorna focos de calor das últimas 48h como GeoJSON (cache 10min)."""
    agora = datetime.now(timezone.utc)

    if _FOCOS_CACHE["validade"] and agora < _FOCOS_CACHE["validade"]:
        return _FOCOS_CACHE["data"]

    limite = agora - timedelta(hours=48)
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
