"""
Configuração central do Banco de Dados e ORM (Object-Relational Mapping).

Gerencia o pool de conexões com o PostgreSQL/PostGIS e define o ciclo de vida
das transações (Session) para o ecossistema do FastAPI.
"""
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings

# Decisão de Infraestrutura (Resiliência): O pool_pre_ping=True
# Emite um "ping" silencioso no banco antes de entregar a conexão para a API.
# Se a conexão caiu (firewall, restart do banco, timeout), o SQLAlchemy a descarta 
# e cria uma nova de forma transparente, evitando o fatídico erro "MySQL/Postgres server has gone away".
#
# TODO: Parametrização do Pool para Produção.
# O MVP usa os defaults do SQLAlchemy. Para escalar, é mandatório definir `pool_size` (ex: 20) 
# e `max_overflow` (ex: 10) aqui no create_engine para evitar esgotamento dos slots do PostgreSQL 
# caso ocorra um pico de acessos simultâneos.
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)

# Autocommit=False garante que as transações sigam o princípio ACID.
# Obriga o desenvolvedor a chamar explicitamente db.commit() ao fim da operação,
# permitindo rollbacks automáticos em caso de erro no meio da regra de negócio.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Classe base declarativa da qual todos os modelos SQLAlchemy herdarão."""
    pass


def get_db():
    """
    Injeção de Dependência (Dependency) para as rotas do FastAPI.
    
    Implementa o padrão 'Session per Request'. Cada chamada de API recebe uma sessão limpa.
    O uso do 'try/finally' é crítico para segurança de infraestrutura: garante que a conexão 
    sempre será devolvida ao Pool no fim da requisição (Prevenção de Connection Leak), 
    mesmo que a rota lance um Erro 500.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def enable_postgis(db):
    """Habilita o motor espacial no banco de dados corrente."""
    # HACK: Execução de DDL (Data Definition Language) via aplicação.
    # Criar extensões via código da API em tempo de execução viola a separação de responsabilidades.
    # A estrutura do banco deve ser governada estritamente pelas Migrações (Alembic/initial_schema.py).
    # Este método foi mantido como um "fallback" de MVP apenas para garantir que a apresentação 
    # não quebre caso o banco de dados seja recriado via script rápido (sem rodar as migrações completas).
    db.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
    db.commit()