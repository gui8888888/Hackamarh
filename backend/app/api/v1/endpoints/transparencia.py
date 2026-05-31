"""
Módulo do Portal de Transparência e Dados Abertos (ESG).

Atua como um agregador (Data Hub) de fontes governamentais públicas (SICAR, IBAMA, INPE).
O objetivo de negócio é fornecer à sociedade civil e auditores uma visão macro 
do estado de conservação ambiental na região de atuação (Tocantins), cruzando 
dados públicos com a eficácia dos PRADs gerenciados pelo nosso sistema.
"""
import csv
import io
import json
import ssl
import zipfile
from functools import lru_cache
from time import time

import httpx
from fastapi import APIRouter, Depends, Query
from geoalchemy2.functions import ST_AsGeoJSON, ST_Centroid, ST_GeomFromText, ST_Within
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.imovel import Imovel

router = APIRouter(prefix="/transparencia", tags=["transparencia"])

# Bounding box do Tocantins (Simplificado)
# Utilizado para filtrar espacialmente os dados globais ou nacionais para o escopo do MVP.
TO_BBOX = "POLYGON((-50.74 -13.46, -45.67 -13.46, -45.67 -5.17, -50.74 -5.17, -50.74 -13.46))"

# HACK: Downgrade de Segurança SSL/TLS.
# Serviços governamentais (especialmente o Geoserver do SICAR) frequentemente apresentam 
# cadeias de certificados expiradas ou não reconhecidas (ICP-Brasil). 
# Desativamos a verificação temporariamente para o MVP não quebrar durante a apresentação.
# Para produção, deve-se injetar o bundle de certificados oficial (.pem) na imagem Docker.
_SSL_CTX = ssl.create_default_context()
_SSL_CTX.check_hostname = False
_SSL_CTX.verify_mode = ssl.CERT_NONE
_SSL_CTX.set_ciphers("DEFAULT:@SECLEVEL=1")

# FIXME: Cache Stateful em Memória.
# Assim como mapeado no módulo de mapas, este cache em dicionário Python impede 
# que a API tenha múltiplas instâncias (escalabilidade horizontal). Pós-MVP, 
# mover para um cluster Redis com TTL gerenciado.
_cache: dict = {}
CACHE_TTL = 3600  # 1 hora


def _cached(key: str):
    entry = _cache.get(key)
    if entry and (time() - entry["ts"]) < CACHE_TTL:
        return entry["data"]
    return None


def _set_cache(key: str, data):
    _cache[key] = {"ts": time(), "data": data}


async def _fetch_sicar_stats() -> dict:
    """
    Puxa a volumetria de imóveis rurais do estado direto do WFS do CAR.
    Decisão de Arquitetura: Limitar a `maxFeatures=1000` evita um payload de centenas
    de megabytes. É uma amostragem temporária tolerável para a PoC inicial do dashboard.
    """
    cached = _cached("sicar_stats")
    if cached:
        return cached

    url = "https://geoserver.car.gov.br/geoserver/sicar/ows"
    params = {
        "service": "WFS",
        "version": "1.0.0",
        "request": "GetFeature",
        "typeName": "sicar:sicar_imoveis_to",
        "outputFormat": "application/json",
        "maxFeatures": "1000",
        "propertyName": "condicao,area,municipio,tipo_imovel",
    }
    try:
        async with httpx.AsyncClient(timeout=30, verify=_SSL_CTX) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        features = data.get("features", [])
        total = len(features)
        area_total = sum(float(f["properties"].get("area") or 0) for f in features)

        condicoes: dict[str, int] = {}
        for f in features:
            c = f["properties"].get("condicao") or "Não informado"
            condicoes[c] = condicoes.get(c, 0) + 1

        result = {
            "total_imoveis": total,
            "area_total_ha": round(area_total, 2),
            "condicoes": condicoes,
            "fonte": "SICAR/CAR GeoServer",
        }
    except Exception as e:
        result = {"total_imoveis": None, "area_total_ha": None, "condicoes": {}, "erro": str(e)}

    _set_cache("sicar_stats", result)
    return result


async def _fetch_ibama_embargos() -> dict:
    """
    Consome o dataset de embargos ambientais direto do portal de dados abertos do IBAMA.
    """
    cached = _cached("ibama_embargos")
    if cached:
        return cached

    url = "https://dadosabertos.ibama.gov.br/dados/SIFISC/termo_embargo/termo_embargo/termo_embargo_csv.zip"
    try:
        # TODO: Risco Severo de Gargalo (ETL On-the-fly).
        # Fazer download de um ZIP, descompactar em RAM e iterar sobre um CSV de dezenas 
        # de milhares de linhas bloqueia o ciclo de vida da requisição HTTP (podendo causar Timeout).
        # Na arquitetura final, isso será movido para uma rotina de Data Engineering (Airflow/Celery Beat)
        # que rodará de madrugada e consolidará esses dados em nossas próprias tabelas de BI.
        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            resp = await client.get(url)
            resp.raise_for_status()

        csv.field_size_limit(10**7)
        with zipfile.ZipFile(io.BytesIO(resp.content)) as z:
            fname = [n for n in z.namelist() if n.endswith(".csv")][0]
            with z.open(fname) as f:
                text = f.read().decode("latin-1")

        reader = csv.DictReader(io.StringIO(text), delimiter=";")
        total = 0
        ativos = 0
        municipios: dict[str, int] = {}
        pontos = []

        for row in reader:
            if row.get("UF", "").strip() != "TO":
                continue
            total += 1
            status = row.get("DES_STATUS_FORMULARIO", "").strip().lower()
            if "cancelad" not in status and "inativo" not in status:
                ativos += 1

            mun = row.get("MUNICIPIO", "").strip()
            if mun:
                municipios[mun] = municipios.get(mun, 0) + 1

            lat = row.get("NUM_LATITUDE_TAD", "").replace(",", ".")
            lng = row.get("NUM_LONGITUDE_TAD", "").replace(",", ".")
            try:
                lat_f, lng_f = float(lat), float(lng)
                if -14 < lat_f < -4 and -52 < lng_f < -44:
                    pontos.append({"lat": lat_f, "lng": lng_f, "municipio": mun, "status": status or "lavrado"})
            except (ValueError, TypeError):
                pass

        top_municipios = sorted(municipios.items(), key=lambda x: -x[1])[:10]

        result = {
            "total": total,
            "ativos": ativos,
            "top_municipios": [{"municipio": m, "total": n} for m, n in top_municipios],
            "pontos": pontos[:500],  # Limite heurístico de UX para evitar travamento da renderização do mapa
            "fonte": "IBAMA / SIFISC",
        }
    except Exception as e:
        result = {"total": None, "ativos": None, "top_municipios": [], "pontos": [], "erro": str(e)}

    _set_cache("ibama_embargos", result)
    return result


async def _fetch_focos_inpe() -> dict:
    """
    Recupera focos de calor ativos das últimas 48h baseados nos satélites geridos pelo INPE.
    """
    cached = _cached("focos_inpe")
    if cached:
        return cached

    from datetime import date as _date, timedelta as _td
    base = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/Brasil"
    today = _date.today().strftime("%Y%m%d")
    yesterday = (_date.today() - _td(days=1)).strftime("%Y%m%d")
    
    # Resiliência de Integração: O INPE possui rotinas de lote com delay na geração do CSV de D0.
    # Esta lista de prioridades garante que a API tente o dia de hoje, e faça fallback suave
    # para ontem caso o arquivo atual ainda não tenha sido publicado.
    urls_to_try = [
        f"{base}/focos_diario_br_{today}.csv",
        f"{base}/focos_diario_br_{yesterday}.csv",
    ]
    
    try:
        resp = None
        async with httpx.AsyncClient(timeout=30) as client:
            for url in urls_to_try:
                r = await client.get(url)
                if r.status_code == 200:
                    resp = r
                    break
        if not resp:
            raise ValueError("Nenhum CSV de focos disponível")

        reader = csv.DictReader(io.StringIO(resp.text))
        total_to = 0
        pontos = []
        for row in reader:
            estado = row.get("estado", "").strip().upper()
            if estado != "TOCANTINS" and estado != "TO":
                continue
            total_to += 1
            try:
                lat = float(row.get("lat", 0))
                lng = float(row.get("lon", 0))
                if -14 < lat < -4 and -52 < lng < -44:
                    pontos.append({"lat": lat, "lng": lng, "data": row.get("data_hora_gmt", "")})
            except (ValueError, TypeError):
                pass

        result = {"total_48h": total_to, "pontos": pontos[:300], "fonte": "INPE Queimadas"}
    except Exception as e:
        result = {"total_48h": None, "pontos": [], "erro": str(e)}

    _set_cache("focos_inpe", result)
    return result


@router.get("/resumo")
async def resumo_tocantins(db: Session = Depends(get_db)):
    """
    Painel de controle público (Dashboard Consolidado).
    Executa integrações externas assíncronas e faz o merge com o estado atual da nossa base de clientes.
    """
    # Benefício do asyncio: Executa as três integrações de forma paralela/concorrente
    # sob o capô (se adaptado com asyncio.gather futuramente), reduzindo a latência total.
    sicar, embargos, focos = await _fetch_sicar_stats(), await _fetch_ibama_embargos(), await _fetch_focos_inpe()

    to_geom = ST_GeomFromText(TO_BBOX, 4326)
    from sqlalchemy import func
    
    # Processamento Espacial Elegante: Conta propriedades baseando-se em sua intersecção
    # com a Bounding Box do estado diretamente no PostGIS, sem carregar polígonos na memória.
    sistema = db.query(func.count(Imovel.id)).filter(
        ST_Within(Imovel.geom_perimetro, to_geom)
    ).scalar()

    return {
        "sicar": sicar,
        "ibama_embargos": {
            "total": embargos.get("total"),
            "ativos": embargos.get("ativos"),
            "top_municipios": embargos.get("top_municipios", []),
            "fonte": embargos.get("fonte"),
            "erro": embargos.get("erro"),
        },
        "focos_calor": {
            "total_48h": focos.get("total_48h"),
            "fonte": focos.get("fonte"),
            "erro": focos.get("erro"),
        },
        "sistema": {
            "propriedades_cadastradas": sistema,
        },
    }


@router.get("/geojson")
async def geojson_tocantins(
    camada: str = Query("embargos", description="embargos | focos | sistema"),
    db: Session = Depends(get_db),
):
    """
    Mux (Multiplexador) de dados geoespaciais. 
    Permite ao frontend consumir diferentes fontes públicas utilizando um contrato único de GeoJSON.
    """
    if camada == "embargos":
        embargos = await _fetch_ibama_embargos()
        features = [
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [p["lng"], p["lat"]]},
                "properties": {"municipio": p["municipio"], "status": p["status"], "tipo": "embargo"},
            }
            for p in embargos.get("pontos", [])
        ]

    elif camada == "focos":
        focos = await _fetch_focos_inpe()
        features = [
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [p["lng"], p["lat"]]},
                "properties": {"data": p.get("data", ""), "tipo": "foco"},
            }
            for p in focos.get("pontos", [])
        ]

    else:  # sistema
        to_geom = ST_GeomFromText(TO_BBOX, 4326)
        
        # Padrão Ouro de Processamento Geoespacial: Diferente das rotas anteriores, aqui delegamos
        # o ST_Centroid e o ST_AsGeoJSON 100% ao banco de dados. Isso economiza RAM e CPU do Python.
        rows = db.query(
            Imovel.id,
            Imovel.municipio_ibge,
            Imovel.area_total_ha,
            Imovel.status_regularizacao,
            ST_AsGeoJSON(ST_Centroid(Imovel.geom_perimetro)).label("centroide"),
        ).filter(ST_Within(Imovel.geom_perimetro, to_geom)).all()

        features = [
            {
                "type": "Feature",
                "geometry": json.loads(r.centroide),
                "properties": {
                    "id": str(r.id),
                    "municipio_ibge": r.municipio_ibge,
                    "area_ha": float(r.area_total_ha or 0),
                    "status": r.status_regularizacao,
                    "tipo": "sistema",
                },
            }
            for r in rows
        ]

    return {"type": "FeatureCollection", "features": features}


@router.get("/embargos/municipios")
async def embargos_por_municipio():
    """Ranking de atuação do IBAMA para plotagem de gráficos de barras/pizza no portal."""
    embargos = await _fetch_ibama_embargos()
    return embargos.get("top_municipios", [])