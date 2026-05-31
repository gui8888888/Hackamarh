"""
Serviço de Integração com o Sistema Nacional de Cadastro Ambiental Rural (SICAR).

Atua como uma Camada Anticorrupção (Anti-Corruption Layer). Abstrai a complexidade 
e instabilidade do serviço WFS (Web Feature Service) do Governo Federal, convertendo 
os payloads brutos em objetos de domínio consumíveis pela nossa API.
"""
import ssl

import httpx
from shapely.geometry import shape
from shapely.ops import unary_union

# HACK: Downgrade de Segurança SSL/TLS.
# Servidores governamentais (GeoServer CAR) frequentemente apresentam cadeias 
# de certificados expiradas ou algoritmos de criptografia obsoletos.
# Desabilitamos a verificação estrita para garantir que o MVP consiga puxar 
# os dados na apresentação. Para produção, deve-se criar um bundle de certificados 
# confiáveis (.pem) exclusivo para o Ministério do Meio Ambiente.
_SSL_CTX = ssl.create_default_context()
_SSL_CTX.check_hostname = False
_SSL_CTX.verify_mode = ssl.CERT_NONE
_SSL_CTX.set_ciphers("DEFAULT:@SECLEVEL=1")

CAR_WFS_URL = "https://geoserver.car.gov.br/geoserver/sicar/ows"


def _layer_perimetro(uf: str) -> str:
    """Resolve dinamicamente o nome da camada WFS baseando-se no estado do imóvel."""
    return f"sicar:sicar_imoveis_{uf.lower()}"


async def _wfs_query(layer: str, codigo_car: str) -> dict | None:
    """
    Executa a requisição espacial padrão OGC WFS.
    O uso do httpx.AsyncClient é mandatório aqui, pois chamadas externas de rede 
    (I/O Bound) bloqueiam a thread principal. Executá-las de forma assíncrona 
    libera o Event Loop do FastAPI para atender outras requisições concorrentes.
    """
    params = {
        "service": "WFS",
        "version": "1.0.0",
        "request": "GetFeature",
        "typeName": layer,
        "outputFormat": "application/json",
        # Delega ao banco de dados do governo a filtragem via Common Query Language (CQL).
        "CQL_FILTER": f"cod_imovel='{codigo_car}'",
        # Força o retorno em coordenadas geográficas padrão Web (WGS84)
        "srsName": "EPSG:4326",
    }
    
    # Timeout de 30s é uma decisão de resiliência, evitando que a nossa API fique 
    # pendurada indefinidamente (hanging) caso o servidor do CAR caia.
    async with httpx.AsyncClient(timeout=30, verify=_SSL_CTX) as client:
        resp = await client.get(CAR_WFS_URL, params=params)
        resp.raise_for_status()
        data = resp.json()
        features = data.get("features", [])
        return features[0] if features else None


async def buscar_imovel_car(codigo_car: str) -> dict:
    """
    Orquestra a busca e extração de metadados e geometrias oficiais do imóvel.
    Lança ValueError caso o código seja inválido ou o CAR tenha sido cancelado na base.
    """
    # Fallback seguro caso o formato padrão (UF-IBGE-HASH) venha malformado no input
    uf = codigo_car.split("-")[0].lower() if "-" in codigo_car else "to"
    layer = _layer_perimetro(uf)

    perimetro_feat = await _wfs_query(layer, codigo_car)
    if not perimetro_feat:
        raise ValueError(f"Código CAR não encontrado: {codigo_car}")

    props = perimetro_feat.get("properties", {})
    geom_perimetro = _to_multipolygon_wkt(perimetro_feat["geometry"])

    # TODO: Fetch de Camadas Ambientais Secundárias (APP e Reserva Legal).
    # O MVP atual extrai apenas o polígono principal da propriedade para ganhar velocidade.
    # Em produção, devemos disparar chamadas assíncronas paralelas (via asyncio.gather) 
    # para as camadas 'sicar_app_XX' e 'sicar_reserva_legal_XX' a fim de popular as 
    # colunas geom_app e geom_reserva_legal de forma fidedigna.
    return {
        "codigo_car": codigo_car,
        "nome": props.get("municipio"),  # SICAR não retorna "nome da fazenda", usamos município como fallback
        "municipio_ibge": int(props.get("cod_municipio_ibge", 0)),
        "area_total_ha": float(props.get("area", 0)),
        "geom_perimetro": geom_perimetro,
        "geom_app": None,  
        "geom_reserva_legal": None,
    }


def _to_multipolygon_wkt(geojson_geom: dict) -> str:
    """
    Sanitizador de Geometrias via biblioteca Shapely.
    
    Decisão Arquitetural: O PostGIS (baseado no nosso esquema alembic) foi tipado
    estritamente para MULTIPOLYGON visando padronização. No entanto, o GeoServer 
    frequentemente retorna polígonos simples (Polygon) para propriedades contínuas.
    Esta função garante o casting (conversão) silenciosa e previne quebras de inserção no banco.
    """
    geom = shape(geojson_geom)
    
    if geom.geom_type == "Polygon":
        from shapely.geometry import MultiPolygon
        geom = MultiPolygon([geom])
    elif geom.geom_type != "MultiPolygon":
        geom = unary_union([geom])
        
    return geom.wkt