import uuid

from geoalchemy2 import Geometry
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Imovel(Base):
    __tablename__ = "imoveis"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    usuario_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    codigo_car = Column(String(50), unique=True, nullable=False)
    nome = Column(String(200), nullable=True)
    municipio_ibge = Column(Integer, nullable=False)
    area_total_ha = Column(Numeric(12, 4), nullable=False)
    geom_perimetro = Column(Geometry("MULTIPOLYGON", srid=4326), nullable=False)
    geom_app = Column(Geometry("MULTIPOLYGON", srid=4326), nullable=True)
    geom_reserva_legal = Column(Geometry("MULTIPOLYGON", srid=4326), nullable=True)
    status_regularizacao = Column(
        Enum("regular", "em_regularizacao", "irregular", name="status_regularizacao"),
        nullable=False,
        default="irregular",
    )
    adesao_pra = Column(Boolean, default=False)
    importado_em = Column(DateTime(timezone=True), server_default=func.now())

    usuario = relationship("Usuario", back_populates="imoveis")
    areas_prad = relationship("AreaPrad", back_populates="imovel", lazy="select")
    alertas = relationship("Alerta", back_populates="imovel", lazy="select")
    licencas = relationship("Licenca", back_populates="imovel", lazy="select")
