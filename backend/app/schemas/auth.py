import uuid
from typing import Literal

from pydantic import BaseModel, EmailStr, field_validator


class CadastroRequest(BaseModel):
    nome: str
    email: EmailStr
    cpf_cnpj: str
    senha: str
    telefone: str | None = None

    @field_validator("cpf_cnpj")
    @classmethod
    def validar_cpf_cnpj(cls, v: str) -> str:
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) not in (11, 14):
            raise ValueError("CPF deve ter 11 dígitos ou CNPJ 14 dígitos")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    senha: str


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UsuarioResponse(BaseModel):
    id: uuid.UUID
    nome: str
    email: str
    tipo: Literal["comum", "especial"]
    telefone: str | None

    model_config = {"from_attributes": True}
