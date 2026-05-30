from shapely import wkb, wkt
from shapely.geometry import mapping


def wkt_to_geojson(wkt_str: str) -> dict:
    geom = wkt.loads(wkt_str)
    return mapping(geom)


def wkb_to_geojson(wkb_element) -> dict | None:
    """Converte elemento GeoAlchemy2 (WKBElement) para dict GeoJSON."""
    if wkb_element is None:
        return None
    geom = wkb.loads(bytes(wkb_element.data))
    return mapping(geom)
