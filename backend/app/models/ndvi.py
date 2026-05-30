from sqlalchemy import BigInteger, Column, Date, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class NdviHistorico(Base):
    __tablename__ = "ndvi_historico"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    area_prad_id = Column(UUID(as_uuid=True), ForeignKey("areas_prad.id"), nullable=False)
    data_referencia = Column(Date, nullable=False)
    ndvi_medio = Column(Numeric(5, 4), nullable=False)
    ndvi_min = Column(Numeric(5, 4), nullable=True)
    ndvi_max = Column(Numeric(5, 4), nullable=True)
    fonte = Column(String(50), nullable=False)
    cobertura_nuvem = Column(Numeric(5, 2), nullable=True)

    area_prad = relationship("AreaPrad", back_populates="ndvi_historico")
