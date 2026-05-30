import uuid

from sqlalchemy import Column, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class EvidenciaCampo(Base):
    __tablename__ = "evidencias_campo"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    area_prad_id = Column(UUID(as_uuid=True), ForeignKey("areas_prad.id"), nullable=False)
    usuario_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    foto_url = Column(String(500), nullable=False)
    latitude = Column(Numeric(10, 7), nullable=False)
    longitude = Column(Numeric(10, 7), nullable=False)
    data_foto = Column(DateTime(timezone=True), nullable=False)
    observacao = Column(Text, nullable=True)

    area_prad = relationship("AreaPrad", back_populates="evidencias")
    usuario = relationship("Usuario", back_populates="evidencias")
