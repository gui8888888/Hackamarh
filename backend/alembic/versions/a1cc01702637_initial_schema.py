"""
initial_schema

Revision ID: a1cc01702637
Revises:
Create Date: 2026-05-30

Migração inicial do banco de dados MVP para monitoramento ambiental.
Estabelece a fundação de dados espaciais via PostGIS para o cruzamento de
imóveis rurais (CAR), Planos de Recuperação de Áreas Degradadas (PRAD) e monitoramento via satélite.
"""
from typing import Sequence, Union

import geoalchemy2
import sqlalchemy as sa
from alembic import op

revision: str = "a1cc01702637"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """
    Aplica as alterações no esquema do banco de dados.
    Habilita suporte geoespacial e estrutura os domínios core (Usuários, Imóveis e Alertas).
    """
    # Necessário para o suporte nativo a tipos espaciais (Geometry) utilizados pelo GeoAlchemy2.
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    op.create_table(
        "usuarios",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("nome", sa.String(200), nullable=False),
        sa.Column("email", sa.String(200), nullable=False),
        sa.Column("cpf_cnpj", sa.String(18), nullable=False),
        sa.Column("senha_hash", sa.String(255), nullable=False),
        sa.Column("tipo", sa.Enum("comum", "especial", name="tipo_usuario"), nullable=False),
        sa.Column("telefone", sa.String(20), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
        sa.UniqueConstraint("cpf_cnpj"),
    )

    # No contexto de Negócio, a estrutura baseada no formato do Cadastro Ambiental Rural (CAR).
    # Escolhemos o SRID 4326 (WGS 84) como padrão em todas as geometrias por ser o 
    # sistema de coordenadas geográficas nativamente consumido pelas bibliotecas de mapas no frontend.
    op.create_table(
        "imoveis",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("usuario_id", sa.UUID(), nullable=False),
        sa.Column("codigo_car", sa.String(50), nullable=False),
        sa.Column("nome", sa.String(200), nullable=True),
        sa.Column("municipio_ibge", sa.Integer(), nullable=False),
        sa.Column("area_total_ha", sa.Numeric(12, 4), nullable=False),
        sa.Column(
            "geom_perimetro",
            geoalchemy2.types.Geometry("MULTIPOLYGON", srid=4326),
            nullable=False,
        ),
        sa.Column(
            "geom_app",
            geoalchemy2.types.Geometry("MULTIPOLYGON", srid=4326),
            nullable=True,
        ),
        sa.Column(
            "geom_reserva_legal",
            geoalchemy2.types.Geometry("MULTIPOLYGON", srid=4326),
            nullable=True,
        ),
        sa.Column(
            "status_regularizacao",
            sa.Enum("regular", "em_regularizacao", "irregular", name="status_regularizacao"),
            nullable=False,
        ),
        sa.Column("adesao_pra", sa.Boolean(), nullable=True),
        sa.Column("importado_em", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["usuario_id"], ["usuarios.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("codigo_car"),
    )

    op.create_table(
        "areas_prad",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("imovel_id", sa.UUID(), nullable=False),
        sa.Column("nome", sa.String(200), nullable=False),
        sa.Column(
            "tipo_area",
            sa.Enum("app", "rl", "uso_restrito", "outra", name="tipo_area_prad"),
            nullable=False,
        ),
        sa.Column("area_ha", sa.Numeric(10, 4), nullable=False),
        sa.Column("geom", geoalchemy2.types.Geometry("POLYGON", srid=4326), nullable=False),
        sa.Column("data_inicio_prad", sa.Date(), nullable=True),
        sa.Column("data_meta_final", sa.Date(), nullable=True),
        
        # HACK: Desnormalização do 'ndvi_atual' e 'status_semaforo' diretamente na área do PRAD.
        # Utilizado temporariamente no MVP para evitar JOINs pesados com a tabela de histórico e 
        # garantir tempo de resposta sub-segundo na renderização do dashboard principal.
        sa.Column("ndvi_atual", sa.Numeric(5, 4), nullable=True),
        sa.Column(
            "status_semaforo",
            sa.Enum("verde", "amarelo", "vermelho", name="status_semaforo"),
            nullable=False,
        ),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["imovel_id"], ["imoveis.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "alertas",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("imovel_id", sa.UUID(), nullable=False),
        sa.Column("area_prad_id", sa.UUID(), nullable=True),
        sa.Column(
            "tipo",
            sa.Enum("ndvi", "foco", "prazo", "desmat", name="tipo_alerta"),
            nullable=False,
        ),
        sa.Column(
            "severidade",
            sa.Enum("baixa", "media", "alta", "critica", name="severidade_alerta"),
            nullable=False,
        ),
        sa.Column("titulo", sa.String(200), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=True),
        sa.Column(
            "geom_ponto",
            geoalchemy2.types.Geometry("POINT", srid=4326),
            nullable=True,
        ),
        sa.Column("lido", sa.Boolean(), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["area_prad_id"], ["areas_prad.id"]),
        sa.ForeignKeyConstraint(["imovel_id"], ["imoveis.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "licencas",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("imovel_id", sa.UUID(), nullable=False),
        sa.Column(
            "tipo",
            sa.Enum("asv", "embargo", "auto", "outro", name="tipo_licenca"),
            nullable=False,
        ),
        sa.Column("numero_documento", sa.String(100), nullable=True),
        sa.Column("data_emissao", sa.Date(), nullable=False),
        sa.Column("data_validade", sa.Date(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("ativo", "cancelado", "vencido", "cumprido", name="status_licenca"),
            nullable=False,
        ),
        sa.Column("fonte", sa.String(50), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=True),
        sa.Column("geom", geoalchemy2.types.Geometry("POLYGON", srid=4326), nullable=True),
        sa.ForeignKeyConstraint(["imovel_id"], ["imoveis.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    # TODO: Em um pós-MVP, ideal implementar upload assíncrono e armazenamento das evidências em um bucket.
    # O modelo atual assume URLs pré-assinadas ou estáticas geradas via API externa.
    op.create_table(
        "evidencias_campo",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("area_prad_id", sa.UUID(), nullable=False),
        sa.Column("usuario_id", sa.UUID(), nullable=False),
        sa.Column("foto_url", sa.String(500), nullable=False),
        sa.Column("latitude", sa.Numeric(10, 7), nullable=False),
        sa.Column("longitude", sa.Numeric(10, 7), nullable=False),
        sa.Column("data_foto", sa.DateTime(timezone=True), nullable=False),
        sa.Column("observacao", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["area_prad_id"], ["areas_prad.id"]),
        sa.ForeignKeyConstraint(["usuario_id"], ["usuarios.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "ndvi_historico",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("area_prad_id", sa.UUID(), nullable=False),
        sa.Column("data_referencia", sa.Date(), nullable=False),
        sa.Column("ndvi_medio", sa.Numeric(5, 4), nullable=False),
        sa.Column("ndvi_min", sa.Numeric(5, 4), nullable=True),
        sa.Column("ndvi_max", sa.Numeric(5, 4), nullable=True),
        sa.Column("fonte", sa.String(50), nullable=False),
        sa.Column("cobertura_nuvem", sa.Numeric(5, 2), nullable=True),
        sa.ForeignKeyConstraint(["area_prad_id"], ["areas_prad.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    
    # Índice composto otimizado para a query de "NDVI mais recente" por área.
    op.create_index(
        "idx_ndvi_area_data",
        "ndvi_historico",
        ["area_prad_id", sa.text("data_referencia DESC")],
    )

    # Decisão de Arquitetura: Os Focos de Calor não possuem Foreign Key para 'imoveis'.
    # Como são importados em massa de fontes públicas, o vínculo com os imóveis
    # é calculado dinamicamente em tempo de execução via intersecção espacial.
    op.create_table(
        "focos_calor",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("geom_ponto", geoalchemy2.types.Geometry("POINT", srid=4326), nullable=False),
        sa.Column("data_hora", sa.DateTime(timezone=True), nullable=False),
        sa.Column("satelite", sa.String(30), nullable=False),
        sa.Column("municipio_ibge", sa.Integer(), nullable=True),
        sa.Column("importado_em", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    """
    Reverte a migração inicial, destruindo as tabelas de domínio em cascata reversa.
    Também elimina os ENUMs customizados do banco de dados para garantir idempotência.
    """
    op.drop_table("focos_calor")
    op.drop_index("idx_ndvi_area_data", table_name="ndvi_historico")
    op.drop_table("ndvi_historico")
    op.drop_table("evidencias_campo")
    op.drop_table("licencas")
    op.drop_table("alertas")
    op.drop_table("areas_prad")
    op.drop_table("imoveis")
    op.drop_table("usuarios")

    op.execute("DROP TYPE IF EXISTS tipo_usuario")
    op.execute("DROP TYPE IF EXISTS status_regularizacao")
    op.execute("DROP TYPE IF EXISTS tipo_area_prad")
    op.execute("DROP TYPE IF EXISTS status_semaforo")
    op.execute("DROP TYPE IF EXISTS tipo_alerta")
    op.execute("DROP TYPE IF EXISTS severidade_alerta")
    op.execute("DROP TYPE IF EXISTS tipo_licenca")
    op.execute("DROP TYPE IF EXISTS status_licenca")