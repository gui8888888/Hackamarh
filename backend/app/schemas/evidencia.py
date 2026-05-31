import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel


class EvidenciaResponse(BaseModel):
    id: uuid.UUID
    area_prad_id: uuid.UUID
    foto_url: str
    latitude: Decimal
    longitude: Decimal
    data_foto: datetime
    observacao: Optional[str] = None

    model_config = {"from_attributes": True}
