import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class AlertaResponse(BaseModel):
    id: uuid.UUID
    imovel_id: uuid.UUID
    area_prad_id: Optional[uuid.UUID] = None
    tipo: str
    severidade: str
    titulo: str
    descricao: Optional[str] = None
    lido: bool
    criado_em: datetime

    model_config = {"from_attributes": True}


class AlertaResumoResponse(BaseModel):
    total: int
    nao_lidos: int
    alertas: list[AlertaResponse]
