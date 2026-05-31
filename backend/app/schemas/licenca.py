import uuid
from datetime import date
from typing import Optional

from pydantic import BaseModel


class LicencaResponse(BaseModel):
    id: uuid.UUID
    imovel_id: uuid.UUID
    tipo: str
    numero_documento: Optional[str] = None
    data_emissao: date
    data_validade: Optional[date] = None
    status: str
    fonte: str
    descricao: Optional[str] = None

    model_config = {"from_attributes": True}


class TimelineEventoResponse(BaseModel):
    data: date
    tipo: str          # embargo | auto | alerta_ndvi | alerta_foco | prazo | desmat | prad
    titulo: str
    descricao: Optional[str] = None
    severidade: Optional[str] = None


class StatusRegularizacaoResponse(BaseModel):
    status: str        # regular | em_reg | irregular
    resumo: str
    total_embargos_ativos: int
    total_autos_ativos: int
    total_alertas_nao_lidos: int
    licencas: list[LicencaResponse]
