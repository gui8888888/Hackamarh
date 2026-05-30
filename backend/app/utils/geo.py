from shapely import wkb, wkt
from shapely.geometry import mapping, shape
from sqlalchemy import text
from sqlalchemy.orm import Session


def wkt_to_geojson(wkt_str: str) -> dict:
    geom = wkt.loads(wkt_str)
    return mapping(geom)


def wkb_to_geojson(wkb_element) -> dict | None:
    """Converte elemento GeoAlchemy2 (WKBElement) para dict GeoJSON."""
    if wkb_element is None:
        return None
    geom = wkb.loads(bytes(wkb_element.data))
    return mapping(geom)


def geojson_to_ewkt(geojson_geom: dict, srid: int = 4326) -> str:
    geom = shape(geojson_geom)
    return f"SRID={srid};{geom.wkt}"


def verificar_sobreposicao(db: Session, geom_ewkt: str, geom_referencia_col) -> bool:
    """Verifica via PostGIS se a geometria se sobrepõe com uma coluna de referência."""
    if geom_referencia_col is None:
        return False
    resultado = db.execute(
        text("SELECT ST_Intersects(ST_GeomFromEWKT(:geom), :ref) AS intersecta"),
        {"geom": geom_ewkt, "ref": geom_referencia_col},
    ).scalar()
    return bool(resultado)
