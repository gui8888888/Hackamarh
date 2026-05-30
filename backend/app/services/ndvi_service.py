"""
Serviço de cálculo NDVI via Microsoft Planetary Computer (Sentinel-2, 10m).
Sem conta, sem chave de API — acesso público via STAC.
"""
from datetime import date
from dateutil.relativedelta import relativedelta

import httpx
import numpy as np
from shapely.geometry import mapping, shape
from sqlalchemy.orm import Session

from app.models.area_prad import AreaPrad
from app.models.ndvi import NdviHistorico

STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"
COLLECTION = "sentinel-2-l2a"


def calcular_semaforo(ndvi: float) -> str:
    if ndvi >= 0.6:
        return "verde"
    if ndvi >= 0.3:
        return "amarelo"
    return "vermelho"


async def buscar_ndvi_mensal(geojson_geom: dict, meses: int = 12) -> list[dict]:
    """
    Busca NDVI médio mensal da área via Planetary Computer.
    Retorna lista de registros prontos para inserir no banco.
    """
    hoje = date.today()
    registros = []

    async with httpx.AsyncClient(timeout=60) as client:
        for i in range(meses, 0, -1):
            mes_inicio = (hoje - relativedelta(months=i)).replace(day=1)
            mes_fim = (mes_inicio + relativedelta(months=1)).replace(day=1)

            resultado = await _ndvi_do_mes(client, geojson_geom, mes_inicio, mes_fim)
            if resultado:
                registros.append({
                    "data_referencia": mes_inicio,
                    **resultado,
                    "fonte": "sentinel2_planetary_computer",
                })

    return registros


async def _ndvi_do_mes(
    client: httpx.AsyncClient,
    geojson_geom: dict,
    data_inicio: date,
    data_fim: date,
) -> dict | None:
    """Busca a cena Sentinel-2 com menor cobertura de nuvem no mês e calcula NDVI."""
    geom = shape(geojson_geom)
    bbox = list(geom.bounds)  # [minx, miny, maxx, maxy]

    # Busca cenas no STAC
    payload = {
        "collections": [COLLECTION],
        "bbox": bbox,
        "datetime": f"{data_inicio.isoformat()}/{data_fim.isoformat()}",
        "query": {"eo:cloud_cover": {"lt": 30}},
        "sortby": [{"field": "eo:cloud_cover", "direction": "asc"}],
        "limit": 1,
    }
    resp = await client.post(f"{STAC_URL}/search", json=payload)
    if resp.status_code != 200:
        return None

    features = resp.json().get("features", [])
    if not features:
        return None

    item = features[0]
    cloud_cover = item["properties"].get("eo:cloud_cover", 0)

    # Assina os assets para download (Planetary Computer exige token de acesso)
    signed = await _assinar_item(client, item)
    if not signed:
        return None

    # Baixa bandas B04 (Red) e B08 (NIR) recortadas pelo bbox
    b04_url = signed["assets"]["B04"]["href"]
    b08_url = signed["assets"]["B08"]["href"]

    ndvi_stats = await _calcular_ndvi_bbox(client, b04_url, b08_url, bbox)
    if not ndvi_stats:
        return None

    return {
        "ndvi_medio": round(ndvi_stats["mean"], 4),
        "ndvi_min": round(ndvi_stats["min"], 4),
        "ndvi_max": round(ndvi_stats["max"], 4),
        "cobertura_nuvem": round(cloud_cover, 1),
    }


async def _assinar_item(client: httpx.AsyncClient, item: dict) -> dict | None:
    """Assina os links do item via Planetary Computer token API."""
    try:
        resp = await client.post(
            "https://planetarycomputer.microsoft.com/api/sas/v1/sign",
            json=item,
        )
        return resp.json() if resp.status_code == 200 else None
    except Exception:
        return None


async def _calcular_ndvi_bbox(
    client: httpx.AsyncClient,
    b04_url: str,
    b08_url: str,
    bbox: list,
) -> dict | None:
    """
    Baixa as bandas via COG (Cloud Optimized GeoTIFF) com range request
    e calcula NDVI médio/min/max dentro do bbox.
    """
    try:
        import io
        import rasterio
        from rasterio.windows import from_bounds
        from rasterio.enums import Resampling

        params = f"?overview_level=2"  # baixa resolução reduzida para velocidade

        async def ler_banda(url: str) -> np.ndarray:
            r = await client.get(url)
            with rasterio.open(io.BytesIO(r.content)) as src:
                window = from_bounds(*bbox, transform=src.transform)
                data = src.read(1, window=window, resampling=Resampling.bilinear)
                return data.astype(float)

        red = await ler_banda(b04_url)
        nir = await ler_banda(b08_url)

        with np.errstate(divide="ignore", invalid="ignore"):
            ndvi = np.where(
                (nir + red) == 0,
                np.nan,
                (nir - red) / (nir + red),
            )

        validos = ndvi[~np.isnan(ndvi)]
        if len(validos) == 0:
            return None

        return {
            "mean": float(np.mean(validos)),
            "min": float(np.min(validos)),
            "max": float(np.max(validos)),
        }
    except Exception:
        return None


async def calcular_e_salvar_ndvi(db: Session, area_prad: AreaPrad, geojson_geom: dict) -> None:
    """Task principal: calcula NDVI real e salva no banco."""
    registros = await buscar_ndvi_mensal(geojson_geom, meses=12)

    for r in registros:
        existente = db.query(NdviHistorico).filter(
            NdviHistorico.area_prad_id == area_prad.id,
            NdviHistorico.data_referencia == r["data_referencia"],
        ).first()
        if not existente:
            db.add(NdviHistorico(area_prad_id=area_prad.id, **r))

    if registros:
        ndvi_atual = registros[-1]["ndvi_medio"]
        area_prad.ndvi_atual = ndvi_atual
        area_prad.status_semaforo = calcular_semaforo(ndvi_atual)

    db.commit()


def atualizar_semaforo(db: Session, area_prad: AreaPrad) -> str:
    ultimo = (
        db.query(NdviHistorico)
        .filter(NdviHistorico.area_prad_id == area_prad.id)
        .order_by(NdviHistorico.data_referencia.desc())
        .first()
    )
    if not ultimo:
        return area_prad.status_semaforo

    status = calcular_semaforo(float(ultimo.ndvi_medio))
    area_prad.ndvi_atual = ultimo.ndvi_medio
    area_prad.status_semaforo = status
    db.commit()
    return status
