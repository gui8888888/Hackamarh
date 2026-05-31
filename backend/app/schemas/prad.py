import uuid
from datetime import date

from pydantic import BaseModel


class CriarAreaPradRequest(BaseModel):
    nome: str
    tipo_area: str  # app | rl | uso_restrito | outra
    area_ha: float
    geojson_geom: dict  # GeoJSON Polygon
    data_inicio_prad: date | None = None
    data_meta_final: date | None = None


class AreaPradResponse(BaseModel):
    id: uuid.UUID
    imovel_id: uuid.UUID
    nome: str
    tipo_area: str
    area_ha: float
    data_inicio_prad: date | None
    data_meta_final: date | None
    ndvi_atual: float | None
    status_semaforo: str

    model_config = {"from_attributes": True}


class AreaPradDetalheResponse(AreaPradResponse):
    geom_geojson: dict | None = None
    sobreposicao_app: bool = False
    sobreposicao_rl: bool = False


class NdviRegistroResponse(BaseModel):
    id: int
    data_referencia: date
    ndvi_medio: float
    ndvi_min: float | None
    ndvi_max: float | None
    fonte: str
    cobertura_nuvem: float | None

    model_config = {"from_attributes": True}


class StatusAreaResponse(BaseModel):
    area_prad_id: uuid.UUID
    nome: str
    status_semaforo: str
    ndvi_atual: float | None
    alertas_ativos: int
    dias_para_meta: int | None
