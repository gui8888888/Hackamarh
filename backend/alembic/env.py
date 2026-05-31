"""
Configuração do ambiente do Alembic para migrações do banco de dados.

A função deste arquivo é atuar como a ponte entre o motor de migração do Alembic e os
modelos SQLAlchemy da aplicação. Ele vai garantir que as credenciais do banco
sejam resolvidas dinamicamente e registrar o metadado necessário para a geração automática de revisões.
"""
import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Resolve a URL de conexão dinamicamente, priorizando a variável de ambiente.
db_url = os.getenv("DATABASE_URL")
if db_url:
    config.set_main_option("sqlalchemy.url", db_url)
else:
    # FIXME: Fallbacks com credenciais hardcoded apenas para agilidade do MVP/dev local.
    # Para produção ou estágios posteriores, devemos forçar o uso de um Secret Manager ou validação estrita do .env.
    postgres_user = os.getenv("POSTGRES_USER", "hackamarh")
    postgres_password = os.getenv("POSTGRES_PASSWORD", "hackamarh123")
    postgres_host = os.getenv("POSTGRES_HOST", "localhost")
    postgres_port = os.getenv("POSTGRES_PORT", "5432")
    postgres_db = os.getenv("POSTGRES_DB", "hackamarh")
    config.set_main_option(
        "sqlalchemy.url",
        f"postgresql+psycopg2://{postgres_user}:{postgres_password}@{postgres_host}:{postgres_port}/{postgres_db}",
    )

# Importação crucial para as migrações automáticas:
# Carrega todos os modelos na memória para que o SQLAlchemy popule o objeto `Base.metadata`.
# Sem isso, o Alembic não conseguiria detectar mudanças estruturais.
import app.models
from app.core.database import Base

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """
    Executa as migrações em modo 'offline'.
    Gera as instruções SQL diretamente em formato de texto sem conectar ao banco de dados.
    Útil para inspeção prévia de queries ou para pipelines CI/CD que exigem scripts SQL puros.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        
        # Filtra objetos fora do schema 'public' ou não definidos explicitamente.
        # Decisão de arquitetura: Essencial para evitar que o Alembic tente modificar
        # tabelas internas de extensões como o PostGIS, o que causaria quebra na funcionalidade geoespacial.
        include_schemas=False,
        include_object=lambda obj, name, type_, reflected, compare_to: (
            obj.schema in (None, "public") if hasattr(obj, "schema") else True
        ),
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """
    Executa as migrações em modo 'online'.
    Estabelece uma conexão real com o banco de dados e aplica as alterações diretamente.
    """
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        
        # O uso do NullPool é intencional aqui. Como o script de migração é efêmero (roda e morre),
        # manter um pool de conexões ativo é desnecessário e pode causar travamentos (hanging) 
        # ou consumir slots de conexão do banco de forma ineficiente durante os deploys.
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_schemas=False,
            # Mantém a mesma consistência do modo offline para ignorar tabelas do PostGIS.
            include_object=lambda obj, name, type_, reflected, compare_to: (
                obj.schema in (None, "public") if hasattr(obj, "schema") else True
            ),
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()