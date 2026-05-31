import uuid
from typing import Any

from pydantic import BaseModel


class VincularImovelRequest(BaseModel):
    codigo_car: str


class ImovelResponse(BaseModel):
    id: uuid.UUID
    codigo_car: str
    nome: str | None
    municipio_ibge: int
    area_total_ha: float
    status_regularizacao: str
    adesao_pra: bool

    model_config = {"from_attributes": True}


class ImovelDetalheResponse(ImovelResponse):
    geom_perimetro_geojson: dict | None = None
    geom_app_geojson: dict | None = None
    geom_reserva_legal_geojson: dict | None = None


class MapaCamadasResponse(BaseModel):
    imovel_id: uuid.UUID
    perimetro: dict | None
    app: dict | None
    reserva_legal: dict | None
    areas_prad: list[dict]
