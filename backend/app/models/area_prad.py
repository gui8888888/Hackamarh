import uuid

from geoalchemy2 import Geometry
from sqlalchemy import Column, Date, DateTime, Enum, ForeignKey, Numeric, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class AreaPrad(Base):
    __tablename__ = "areas_prad"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    imovel_id = Column(UUID(as_uuid=True), ForeignKey("imoveis.id"), nullable=False)
    nome = Column(String(200), nullable=False)
    tipo_area = Column(
        Enum("app", "rl", "uso_restrito", "outra", name="tipo_area_prad"),
        nullable=False,
    )
    area_ha = Column(Numeric(10, 4), nullable=False)
    geom = Column(Geometry("POLYGON", srid=4326), nullable=False)
    data_inicio_prad = Column(Date, nullable=True)
    data_meta_final = Column(Date, nullable=True)
    ndvi_atual = Column(Numeric(5, 4), nullable=True)
    status_semaforo = Column(
        Enum("verde", "amarelo", "vermelho", name="status_semaforo"),
        nullable=False,
        default="vermelho",
    )
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    imovel = relationship("Imovel", back_populates="areas_prad")
    ndvi_historico = relationship("NdviHistorico", back_populates="area_prad", lazy="select")
    alertas = relationship("Alerta", back_populates="area_prad", lazy="select")
    evidencias = relationship("EvidenciaCampo", back_populates="area_prad", lazy="select")
