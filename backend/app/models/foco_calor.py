from geoalchemy2 import Geometry
from sqlalchemy import BigInteger, Column, DateTime, Integer, String, func

from app.core.database import Base


class FocoCalor(Base):
    __tablename__ = "focos_calor"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    geom_ponto = Column(Geometry("POINT", srid=4326), nullable=False)
    data_hora = Column(DateTime(timezone=True), nullable=False)
    satelite = Column(String(30), nullable=False)
    municipio_ibge = Column(Integer, nullable=True)
    importado_em = Column(DateTime(timezone=True), server_default=func.now())
