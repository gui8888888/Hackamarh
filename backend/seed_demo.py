"""
Serviço de Ingestão de Massa de Dados Realistas (Seed).

Script de automação para popular o ambiente com um dataset consolidado da 
propriedade de demonstração (Arapoema/TO). Este script garante que qualquer 
instância limpa do banco de dados possua um cenário de "Estado da Arte" para 
apresentação, com alertas ativos, séries temporais e pendências legais consistentes.
"""
import sys
sys.path.insert(0, "/app")

import uuid
import random
from datetime import date, timedelta, timezone, datetime
from decimal import Decimal

from geoalchemy2.shape import from_shape
from shapely.geometry import Polygon
from sqlalchemy import text

from app.core.database import SessionLocal
from app.models.area_prad import AreaPrad
from app.models.ndvi import NdviHistorico
from app.models.alerta import Alerta
from app.models.licenca import Licenca

# Identificadores fixos para permitir a re-execução do seed sem criar novos IDs
IMOVEL_ID = uuid.UUID("01f7e640-15f4-4303-a4a9-c4bb171e344d")
USER_ID   = uuid.UUID("a98e6a1a-545b-4f07-9a0c-a115e1d29837")

db = SessionLocal()

# ── Limpeza Estruturada (Idempotência) ────────────────────────────────────────
# Remove registros legados garantindo um estado limpo antes do novo seed.
for model in [NdviHistorico, Alerta, Licenca, AreaPrad]:
    db.query(model).filter(model.imovel_id == IMOVEL_ID if hasattr(model, "imovel_id") else 
                           model.area_prad_id.in_(db.query(AreaPrad.id).filter_by(imovel_id=IMOVEL_ID))).delete(synchronize_session=False)
db.commit()

# ── 1. Geração de Geometrias PRAD (Spatial Mocking) ───────────────────────────
def make_poly(lon, lat, size=0.01):
    """Cria um polígono quadrado para simular áreas degradadas no PostGIS."""
    return from_shape(Polygon([
        (lon, lat), (lon+size, lat), (lon+size, lat+size),
        (lon, lat+size), (lon, lat)
    ]), srid=4326)

prad_a = AreaPrad(
    id=uuid.uuid4(), imovel_id=IMOVEL_ID,
    nome="Talhão A — Margem do Córrego", tipo_area="app", area_ha=38.5,
    geom=make_poly(-49.155, -7.660),
    data_inicio_prad=date(2023, 3, 1), data_meta_final=date(2026, 12, 31),
    ndvi_atual=Decimal("0.61"), status_semaforo="verde",
)
prad_b = AreaPrad(
    id=uuid.uuid4(), imovel_id=IMOVEL_ID,
    nome="Talhão B — Reserva Legal Sul", tipo_area="rl", area_ha=72.0,
    geom=make_poly(-49.170, -7.675),
    data_inicio_prad=date(2022, 6, 15), data_meta_final=date(2026, 6, 15),
    ndvi_atual=Decimal("0.44"), status_semaforo="amarelo",
)
prad_c = AreaPrad(
    id=uuid.uuid4(), imovel_id=IMOVEL_ID,
    nome="Talhão C — Área Degradada Norte", tipo_area="outra", area_ha=21.2,
    geom=make_poly(-49.140, -7.650),
    data_inicio_prad=date(2024, 1, 10), data_meta_final=date(2027, 1, 10),
    ndvi_atual=Decimal("0.23"), status_semaforo="vermelho",
)
db.add_all([prad_a, prad_b, prad_c])
db.commit()

# ── 2. NDVI Histórico (Simulação de Séries Temporais) ────────────────────────
def ndvi_series(prad_id, values, fonte="sentinel2"):
    """
    Constrói a série temporal sintética.
    Nota: A consistência entre estes valores e o 'ndvi_atual' no objeto AreaPrad
    acima é crucial para a integridade da demonstração.
    """
    today = date.today()
    rows = []
    for i, v in enumerate(values):
        ref = date(today.year - 1 if today.month <= i else today.year,
                   ((today.month - len(values) + i) % 12) or 12, 1)
        rows.append(NdviHistorico(
            area_prad_id=prad_id, data_referencia=ref,
            ndvi_medio=Decimal(str(round(v, 4))),
            ndvi_min=Decimal(str(round(v - 0.05, 4))),
            ndvi_max=Decimal(str(round(v + 0.05, 4))),
            fonte=fonte, cobertura_nuvem=Decimal("12.5"),
        ))
    return rows

db.add_all(ndvi_series(prad_a.id, [0.38, 0.41, 0.44, 0.47, 0.50, 0.53, 0.54, 0.56, 0.57, 0.58, 0.60, 0.61]))
db.add_all(ndvi_series(prad_b.id, [0.50, 0.52, 0.49, 0.51, 0.48, 0.46, 0.47, 0.45, 0.44, 0.43, 0.44, 0.44]))
db.add_all(ndvi_series(prad_c.id, [0.35, 0.33, 0.31, 0.30, 0.29, 0.31, 0.28, 0.26, 0.25, 0.24, 0.23, 0.23]))
db.commit()

# ── 3. Alertas e Conformidade (Gatilhos de UI/UX) ───────────────────────────
# Os alertas abaixo foram calibrados para testar os estados "crítico", "alerta" e "aviso".
now = datetime.now(tz=timezone.utc)
db.add_all([
    Alerta(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID, area_prad_id=prad_c.id,
        tipo="ndvi", severidade="alta",
        titulo="NDVI em declínio — Talhão C",
        descricao="Queda consecutiva nos últimos 3 meses. Verificar cobertura vegetal.",
        lido=False, criado_em=now - timedelta(days=3),
    ),
    Alerta(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID, area_prad_id=prad_b.id,
        tipo="ndvi", severidade="media",
        titulo="NDVI abaixo da meta — Talhão B",
        descricao="Índice de 0.44 abaixo da faixa verde (≥0.60) esperada para esta fase do PRAD.",
        lido=False, criado_em=now - timedelta(days=8),
    ),
    Alerta(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID,
        tipo="prazo", severidade="media",
        titulo="Prazo do PRAD — Talhão B vence em 6 meses",
        descricao="Meta de recuperação: junho de 2026. Acompanhe o progresso.",
        lido=True, criado_em=now - timedelta(days=15),
    ),
    Alerta(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID,
        tipo="foco", severidade="critica",
        titulo="Foco de calor detectado próximo ao imóvel",
        descricao="Foco registrado pelo satélite AQUA_M-T a 3,2 km do Talhão C em 28/05/2026.",
        lido=False, criado_em=now - timedelta(days=1),
    ),
])
db.commit()

# ── 4. Licenças e Pendências Legais ──────────────────────────────────────────
db.add_all([
    Licenca(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID,
        tipo="asv", numero_documento="ASV-TO-2022-00481",
        data_emissao=date(2022, 4, 10), data_validade=date(2027, 4, 10),
        status="ativo", fonte="IBAMA/SINAFLOR",
        descricao="Autorização de Supressão de Vegetação — área consolidada.",
    ),
    Licenca(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID,
        tipo="auto", numero_documento="AI-TO-2021-003914",
        data_emissao=date(2021, 8, 22), data_validade=None,
        status="cumprido", fonte="IBAMA/Fiscalização",
        descricao="Auto de infração por supressão irregular de APP. Convertido em PRAD.",
    ),
    Licenca(
        id=uuid.uuid4(), imovel_id=IMOVEL_ID,
        tipo="embargo", numero_documento="EMB-TO-2021-00391",
        data_emissao=date(2021, 8, 22), data_validade=date(2026, 12, 31),
        status="ativo", fonte="IBAMA/Embargos",
        descricao="Embargo parcial — área APP do córrego. Suspensão condicionada ao cumprimento do PRAD.",
    ),
])
db.commit()
db.close()

print("✅ Seed concluído: 3 PRAD, 36 pontos NDVI, 4 alertas, 3 licenças")