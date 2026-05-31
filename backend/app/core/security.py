"""
Módulo Core de Segurança, Criptografia e Autorização (IAM).

Implementa a fundação de autenticação baseada em tokens JWT (JSON Web Tokens) e o hash 
de credenciais. O design inicial foi pensado para facilitar a integração com clientes 
(Web/Mobile) utilizando o padrão "Bearer Authentication".
"""
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db

# Decisão de Segurança: A escolha do algoritmo BCrypt não é por acaso. Ele inclui
# o 'salt' nativamente na string final e aplica um fator de custo computacional 
# que mitiga de forma muito eficiente ataques de força bruta ou Rainbow Tables.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Handler nativo do FastAPI para abstrair a leitura do header "Authorization: Bearer <token>"
bearer_scheme = HTTPBearer()


def hash_password(password: str) -> str:
    """Gera um hash irreversível de sentido único para a senha do usuário."""
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    """Verifica se a senha em texto claro corresponde ao hash armazenado no banco."""
    return pwd_context.verify(plain, hashed)


def create_access_token(subject: str) -> str:
    """
    Emite o token de acesso principal.
    A expiração curta (configurada via ACCESS_TOKEN_EXPIRE_MINUTES) atua como contenção
    de danos: caso o token seja interceptado (ex: XSS), ele perderá validade rapidamente.
    """
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    return jwt.encode(
        {"sub": subject, "exp": expire, "type": "access"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def create_refresh_token(subject: str) -> str:
    """
    Emite o token de renovação de sessão.
    Armazenado de forma segura no cliente (ex: HttpOnly Cookies ou Secure Storage no mobile),
    permite a revalidação da identidade sem forçar o usuário a digitar a senha frequentemente.
    """
    expire = datetime.now(timezone.utc) + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )
    return jwt.encode(
        {"sub": subject, "exp": expire, "type": "refresh"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def decode_token(token: str, expected_type: str = "access") -> str:
    """
    Valida a assinatura criptográfica e a integridade do payload do JWT.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        
        # Prevenção de Ataque de Confusão de Token (Token Confusion).
        # Garante que um atacante não possa enviar um 'refresh_token' válido em um endpoint 
        # que espera um 'access_token', explorando permissões indevidas.
        if payload.get("type") != expected_type:
            raise JWTError("wrong token type")
            
        sub: str = payload.get("sub")
        if sub is None:
            raise JWTError("missing sub")
            
        return sub
    except JWTError:
        # Padroniza a resposta para falhas de decodificação genéricas,
        # dificultando a engenharia reversa das regras de token pelo atacante.
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido ou expirado",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)],
    db: Session = Depends(get_db),
):
    """
    Dependência injetada (Dependency) nas rotas protegidas para extrair o usuário autenticado.
    """
    # HACK: Importação inline utilizada para evitar falhas de inicialização 
    # causadas por Circular Import entre o módulo de modelos e o de segurança.
    from app.models.usuario import Usuario

    user_id = decode_token(credentials.credentials, "access")
    
    # FIXME: Paradoxo do JWT (Stateful JWT).
    # O principal benefício do JWT é ser Stateless (não exigir ida ao banco de dados). 
    # Buscar o usuário via `db.get` a cada requisição HTTP anula essa vantagem, criando um 
    # gargalo severo de I/O na API sob carga elevada. 
    # Adotado no MVP por permitir revogação imediata (ex: bloquear um usuário e refletir na hora).
    # Para produção, o ideal é serializar permissões essenciais no payload do próprio token 
    # ou usar cache distribuído (Redis) para buscar o perfil do usuário.
    user = db.get(Usuario, user_id)
    
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário não encontrado")
        
    return user