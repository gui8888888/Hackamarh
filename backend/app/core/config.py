"""
Módulo de Configuração Centralizada (12-Factor App - Factor III: Config).

Utiliza o Pydantic Settings para validar e carregar variáveis de ambiente.
Garante que a aplicação falhe rapidamente (Fail Fast) na inicialização (startup) 
se alguma variável obrigatória de infraestrutura estiver ausente ou tipada incorretamente, 
evitando bugs em tempo de execução no MVP.
"""
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Decisão de Infraestrutura: Carrega do .env localmente, mas prioriza variáveis 
    # injetadas nativamente pelo SO (ex: via Docker/Kubernetes ConfigMaps).
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # =========================================================================
    # Database
    # =========================================================================
    # FIXME: Valores Default Hardcoded.
    # Ter credenciais cravadas no código facilita o onboarding local dos desenvolvedores
    # do Hackathon, mas representa um risco severo se o repositório for público.
    # Pós-MVP: Remover defaults. Obrigar a injeção via pipeline CI/CD (ex: GitHub Secrets).
    POSTGRES_USER: str = "hackamarh"
    POSTGRES_PASSWORD: str = "hackamarh123"
    POSTGRES_DB: str = "hackamarh"
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432

    @property
    def DATABASE_URL(self) -> str:
        """Monta a connection string dinamicamente para injeção no SQLAlchemy."""
        return (
            f"postgresql+psycopg2://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    # =========================================================================
    # Mensageria / Cache
    # =========================================================================
    REDIS_URL: str = "redis://localhost:6379/0"

    # =========================================================================
    # Segurança (IAM / JWT)
    # =========================================================================
    # FIXME: Risco Criptográfico.
    # O uso do "change-me-in-production" invalida a segurança do JWT se esquecido.
    # Para produção, a inicialização da API deve lançar um erro fatal (ValueError)
    # se a SECRET_KEY tiver menos de 32 caracteres gerados por entropia criptográfica.
    SECRET_KEY: str = "change-me-in-production"
    ALGORITHM: str = "HS256"
    
    # Decisão de Negócio (Sessão): 
    # O Access Token curto (30 min) mitigará roubo de sessão. 
    # O Refresh Token longo (7 dias) foca em UX, evitando que o produtor rural perca 
    # o login no aplicativo móvel em áreas sem internet.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # =========================================================================
    # App e CORS
    # =========================================================================
    # HACK: Modo Debug ativo por padrão. 
    # Facilita a vida da equipe de frontend durante a apresentação do MVP (stack traces detalhados).
    # Desativar obrigatoriamente antes do deploy final.
    DEBUG: bool = True
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_origins(cls, v):
        """Hook do Pydantic para pre-processamento de origens."""
        return v

    @property
    def allowed_origins_list(self) -> list[str]:
        """
        Converte a string separada por vírgulas em lista para injeção no middleware CORS.
        Previne erros comuns de configuração de ambiente onde espaços em branco quebram o roteamento web.
        """
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    # =========================================================================
    # Storage
    # =========================================================================
    UPLOAD_DIR: str = "/app/uploads"


settings = Settings()