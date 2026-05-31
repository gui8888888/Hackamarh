"""
Módulo de Identidade e Gestão de Acessos (IAM).

Implementa a autenticação baseada em tokens JWT (JSON Web Tokens). 
A escolha pelo modelo stateless (sem estado no servidor) no MVP facilita a 
escalabilidade horizontal da API, delegando o armazenamento do estado da sessão 
para o client-side (Frontend/Mobile).
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.usuario import Usuario
from app.schemas.auth import (
    CadastroRequest,
    LoginRequest,
    RefreshRequest,
    TokenResponse,
    UsuarioResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/cadastro", response_model=UsuarioResponse, status_code=status.HTTP_201_CREATED)
def cadastro(body: CadastroRequest, db: Session = Depends(get_db)):
    """
    Realiza o onboarding de novos produtores/usuários no sistema.
    """
    # TODO: Refatorar validação de duplicidade. 
    # Atualmente, usar .first() antes de inserir gera uma vulnerabilidade de "Race Condition" 
    # em casos de acessos altamente concorrentes. O ideal para o pós-MVP é delegar essa
    # validação para o banco de dados capturando um `IntegrityError` do SQLAlchemy.
    if db.query(Usuario).filter(Usuario.email == body.email).first():
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")
    if db.query(Usuario).filter(Usuario.cpf_cnpj == body.cpf_cnpj).first():
        raise HTTPException(status_code=400, detail="CPF/CNPJ já cadastrado")

    user = Usuario(
        nome=body.nome,
        email=body.email,
        cpf_cnpj=body.cpf_cnpj,
        senha_hash=hash_password(body.senha),
        telefone=body.telefone,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    """
    Autentica o usuário e emite o par de chaves JWT (Access e Refresh).
    """
    user = db.query(Usuario).filter(Usuario.email == body.email).first()
    
    # Decisão de Segurança: A mensagem genérica "Credenciais inválidas" é intencional.
    # Ela segue as diretrizes da OWASP para evitar ataques de Enumeração de Usuários, 
    # não revelando ao atacante se o erro foi no e-mail ou na senha.
    if not user or not verify_password(body.senha, user.senha_hash):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    # TODO: Pós-MVP, implementar um mecanismo de Rate Limiting (ex: Redis/SlowAPI) 
    # nesta rota para mitigar ataques de força bruta e credential stuffing.
    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh(body: RefreshRequest, db: Session = Depends(get_db)):
    """
    Renova o access_token utilizando um refresh_token válido.
    Minimiza a exposição de credenciais, mantendo o access_token com tempo de vida curto (ex: 15min).
    """
    user_id = decode_token(body.refresh_token, "refresh")
    user = db.get(Usuario, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="Usuário não encontrado")

    # FIXME: Risco de Reuso de Token (Token Rotation).
    # O MVP atual não invalida (blacklist) o refresh_token antigo após o uso. 
    # Para produção, é obrigatório implementar rotação de tokens com persistência em Redis 
    # para permitir logout forçado e evitar que tokens roubados sejam usados indefinidamente.
    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.get("/me", response_model=UsuarioResponse)
def me(current_user: Usuario = Depends(get_current_user)):
    """
    Retorna o contexto do usuário autenticado.
    Contexto de Arquitetura: Essencial para Single Page Applications (React/Vue). 
    Usado para reidratar o estado global da aplicação (Store/Context API) durante 
    o carregamento inicial da página ("F5"), evitando armazenar dados sensíveis no LocalStorage.
    """
    return current_user