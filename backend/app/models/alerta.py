import uuid

from geoalchemy2 import Geometry
from sqlalchemy import Boolean, Column, DateTime, Enum, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Alerta(Base):
    __tablename__ = "alertas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    imovel_id = Column(UUID(as_uuid=True), ForeignKey("imoveis.id"), nullable=False)
    area_prad_id = Column(UUID(as_uuid=True), ForeignKey("areas_prad.id"), nullable=True)
    tipo = Column(
        Enum("ndvi", "foco", "prazo", "desmat", name="tipo_alerta"),
        nullable=False,
    )
    severidade = Column(
        Enum("baixa", "media", "alta", "critica", name="severidade_alerta"),
        nullable=False,
    )
    titulo = Column(String(200), nullable=False)
    descricao = Column(Text, nullable=True)
    geom_ponto = Column(Geometry("POINT", srid=4326), nullable=True)
    lido = Column(Boolean, default=False)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    imovel = relationship("Imovel", back_populates="alertas")
    area_prad = relationship("AreaPrad", back_populates="alertas")
