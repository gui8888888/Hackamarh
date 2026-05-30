import httpx
from shapely.geometry import mapping, shape
from shapely.ops import unary_union

CAR_WFS_URL = "https://geoserver.car.gov.br/geoserver/sicar/ows"

LAYER_MAP = {
    "perimetro": "sicar:cars_publicos",
    "app": "sicar:areas_app",
    "reserva_legal": "sicar:areas_reserva_legal",
}


async def _wfs_query(layer: str, codigo_car: str) -> dict | None:
    params = {
        "service": "WFS",
        "version": "2.0.0",
        "request": "GetFeature",
        "typeName": layer,
        "outputFormat": "application/json",
        "CQL_FILTER": f"cod_imovel='{codigo_car}'",
        "srsName": "EPSG:4326",
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(CAR_WFS_URL, params=params)
        resp.raise_for_status()
        data = resp.json()
        features = data.get("features", [])
        return features[0] if features else None


async def buscar_imovel_car(codigo_car: str) -> dict:
    """
    Retorna dict com geometrias WKT do imóvel, APP e RL a partir do código CAR.
    Lança ValueError se o código não for encontrado.
    """
    perimetro_feat = await _wfs_query(LAYER_MAP["perimetro"], codigo_car)
    if not perimetro_feat:
        raise ValueError(f"Código CAR não encontrado: {codigo_car}")

    props = perimetro_feat.get("properties", {})
    geom_perimetro = _to_multipolygon_wkt(perimetro_feat["geometry"])

    app_feat = await _wfs_query(LAYER_MAP["app"], codigo_car)
    geom_app = _to_multipolygon_wkt(app_feat["geometry"]) if app_feat else None

    rl_feat = await _wfs_query(LAYER_MAP["reserva_legal"], codigo_car)
    geom_rl = _to_multipolygon_wkt(rl_feat["geometry"]) if rl_feat else None

    return {
        "codigo_car": codigo_car,
        "nome": props.get("nom_imovel"),
        "municipio_ibge": int(props.get("cod_municipio", 0)),
        "area_total_ha": float(props.get("num_area", 0)),
        "geom_perimetro": geom_perimetro,
        "geom_app": geom_app,
        "geom_reserva_legal": geom_rl,
    }


def _to_multipolygon_wkt(geojson_geom: dict) -> str:
    geom = shape(geojson_geom)
    if geom.geom_type == "Polygon":
        from shapely.geometry import MultiPolygon
        geom = MultiPolygon([geom])
    elif geom.geom_type != "MultiPolygon":
        geom = unary_union([geom])
    return geom.wkt
