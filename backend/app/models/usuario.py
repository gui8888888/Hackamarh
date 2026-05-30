import uuid

from sqlalchemy import Boolean, Column, DateTime, Enum, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nome = Column(String(200), nullable=False)
    email = Column(String(200), unique=True, nullable=False)
    cpf_cnpj = Column(String(18), unique=True, nullable=False)
    senha_hash = Column(String(255), nullable=False)
    tipo = Column(Enum("comum", "especial", name="tipo_usuario"), nullable=False, default="comum")
    telefone = Column(String(20), nullable=True)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    imoveis = relationship("Imovel", back_populates="usuario", lazy="select")
    evidencias = relationship("EvidenciaCampo", back_populates="usuario", lazy="select")
