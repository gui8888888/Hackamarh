"""
Utilitários de Transformação Geoespacial (Bridge).

Atua como a camada de tradução entre as diferentes representações espaciais do sistema:
o formato binário do banco de dados (WKB/PostGIS), os objetos matemáticos manipuláveis 
em memória (Shapely) e o formato padrão de consumo da API/Frontend (GeoJSON).
"""
from shapely import wkb, wkt
from shapely.geometry import mapping, shape
from sqlalchemy import text
from sqlalchemy.orm import Session


def wkt_to_geojson(wkt_str: str) -> dict:
    """Converte Well-Known Text (WKT) para GeoJSON de forma eficiente via Shapely."""
    geom = wkt.loads(wkt_str)
    return mapping(geom)


def wkb_to_geojson(wkb_element) -> dict | None:
    """
    Decodifica o formato binário interno do GeoAlchemy2 (WKBElement) para GeoJSON.
    """
    # TODO: Gargalo de Serialização Espacial (CPU-Bound).
    # A conversão de geometrias pesadas (ex: polígonos irregulares com milhares de vértices) 
    # de WKB para GeoJSON na memória do Python degrada o tempo de resposta da API sob alto tráfego.
    # Pós-MVP, a recomendação é forçar a engine do PostGIS a devolver o dado já em
    # formato JSON utilizando a função `ST_AsGeoJSON` diretamente nas queries do SQLAlchemy.
    if wkb_element is None:
        return None
        
    geom = wkb.loads(bytes(wkb_element.data))
    return mapping(geom)


def geojson_to_ewkt(geojson_geom: dict, srid: int = 4326) -> str:
    """
    Gera o Extended Well-Known Text (EWKT) necessário para inserções nativas no PostGIS.

    Decisão de Arquitetura: O SRID 4326 (Sistema de Coordenadas Geográficas WGS 84) é
    injetado por padrão para garantir alinhamento absoluto com o GPS global e com as 
    bibliotecas de renderização de mapas do Frontend (ex: Mapbox GL JS / Leaflet).
    """
    geom = shape(geojson_geom)
    return f"SRID={srid};{geom.wkt}"


def verificar_sobreposicao(db: Session, geom_ewkt: str, geom_referencia_col) -> bool:
    """
    Verifica a intersecção física entre duas geometrias delegando o cálculo ao banco de dados.
    
    Decisão Arquitetural (PostGIS vs Python):
    Validar intersecção espacial trazendo os polígonos inteiros para instanciar objetos Shapely 
    na RAM da API (usando `geom.intersects()`) seria catastrófico em escalabilidade. 
    O uso de `ST_Intersects` direto no SQL tira proveito dos índices espaciais (GiST) do PostGIS, 
    garantindo que o cruzamento de áreas rurais complexas retorne em milissegundos.
    """
    if geom_referencia_col is None:
        return False
        
    resultado = db.execute(
        text("SELECT ST_Intersects(ST_GeomFromEWKT(:geom), :ref) AS intersecta"),
        {"geom": geom_ewkt, "ref": geom_referencia_col},
    ).scalar()
    
    return bool(resultado)