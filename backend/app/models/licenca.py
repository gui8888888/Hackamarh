import uuid

from geoalchemy2 import Geometry
from sqlalchemy import Column, Date, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Licenca(Base):
    __tablename__ = "licencas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    imovel_id = Column(UUID(as_uuid=True), ForeignKey("imoveis.id"), nullable=False)
    tipo = Column(
        Enum("asv", "embargo", "auto", "outro", name="tipo_licenca"),
        nullable=False,
    )
    numero_documento = Column(String(100), nullable=True)
    data_emissao = Column(Date, nullable=False)
    data_validade = Column(Date, nullable=True)
    status = Column(
        Enum("ativo", "cancelado", "vencido", "cumprido", name="status_licenca"),
        nullable=False,
    )
    fonte = Column(String(50), nullable=False)
    descricao = Column(Text, nullable=True)
    geom = Column(Geometry("POLYGON", srid=4326), nullable=True)

    imovel = relationship("Imovel", back_populates="licencas")
