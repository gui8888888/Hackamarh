"""
Serviço Gerador de Massa de Dados para Demonstração (Mock/Seed).

Isola a criação de dados sintéticos para não poluir as regras de negócio reais da aplicação.
Contexto de MVP: Utilizado para popular o dashboard imediatamente após o cadastro de um 
imóvel, permitindo que a banca avaliadora visualize gráficos de NDVI, mapas e alertas 
sem a necessidade de aguardar semanas pelo processamento real de imagens de satélite.
"""
import random
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import Polygon
from sqlalchemy.orm import Session

from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.licenca import Licenca
from app.models.ndvi import NdviHistorico


def _offset_polygon(centroid_lon: float, centroid_lat: float, offset_lon: float, offset_lat: float, size: float) -> object:
    """
    Gera um polígono quadrado fictício próximo ao centro da fazenda.
    Utilizado para criar geometrias de PRAD compatíveis com o Leaflet/Mapbox no frontend,
    garantindo que o avaliador tenha algo visual para interagir no mapa durante o pitch.
    """
    lon = centroid_lon + offset_lon
    lat = centroid_lat + offset_lat
    return from_shape(
        Polygon([(lon, lat), (lon + size, lat), (lon + size, lat + size), (lon, lat + size), (lon, lat)]),
        srid=4326,
    )


def _ndvi_series(prad_id: uuid.UUID, base_ndvi: float, trend: str) -> list[NdviHistorico]:
    """
    Constrói uma série temporal sintética de 12 meses de NDVI.
    Decisão de UX: A injeção de tendências ("rising", "falling") garante que os gráficos
    de linha no Frontend não fiquem estáticos (flat) e força o acionamento das regras 
    de status_semaforo (verde/amarelo/vermelho) para demonstração.
    """
    rows = []
    today = date.today()
    for i in range(12):
        month_offset = 11 - i
        ref_month = today.month - month_offset
        ref_year = today.year
        while ref_month <= 0:
            ref_month += 12
            ref_year -= 1
        ref = date(ref_year, ref_month, 1)

        # Simulação de variabilidade natural da biomassa com ruído randômico controlado
        if trend == "rising":
            v = base_ndvi - 0.25 + (i * 0.025) + random.uniform(-0.02, 0.02)
        elif trend == "falling":
            v = base_ndvi + 0.15 - (i * 0.02) + random.uniform(-0.02, 0.02)
        else:
            v = base_ndvi + random.uniform(-0.04, 0.04)

        v = round(max(0.05, min(0.95, v)), 4)
        rows.append(NdviHistorico(
            area_prad_id=prad_id,
            data_referencia=ref,
            ndvi_medio=Decimal(str(v)),
            ndvi_min=Decimal(str(round(v - 0.05, 4))),
            ndvi_max=Decimal(str(round(v + 0.05, 4))),
            fonte="sentinel2",
            cobertura_nuvem=Decimal(str(round(random.uniform(2, 18), 1))),
        ))
    return rows


def seed_imovel(db: Session, imovel: Imovel) -> None:
    """
    Gera dados fictícios de demo para o imóvel recém-vinculado.
    """
    # HACK: Rotina exclusiva para MVP/Apresentação.
    # Em produção, este serviço deve ser completamente deletado ou protegido 
    # por variáveis de ambiente (ex: IF settings.ENV != 'demo': return).
    
    try:
        # Extrai centróide nativamente via biblioteca Shapely para posicionar os PRADs
        shape = to_shape(imovel.geom_perimetro)
        c = shape.centroid
        cx, cy = c.x, c.y
    except Exception:
        # Fallback de Resiliência: Coordenadas cravadas no centro do Tocantins.
        # Evita que uma geometria corrompida vinda do GeoServer quebre a apresentação inteira.
        cx, cy = -48.3, -10.2  

    # Escala dinâmica: Adapta o tamanho do PRAD fictício ao tamanho real do imóvel 
    # cadastrado para evitar polígonos desenhados fora dos limites da fazenda.
    sz = min(0.018, max(0.004, float(imovel.area_total_ha or 50) / 50000))

    today = date.today()

    # ── 1. Áreas PRAD (Acionamento de Semáforos) ─────────────────────────────
    prad_a = AreaPrad(
        id=uuid.uuid4(), imovel_id=imovel.id,
        nome="Talhão A — Margem do Córrego", tipo_area="app", area_ha=round(float(imovel.area_total_ha or 100) * 0.12, 1),
        geom=_offset_polygon(cx, cy, -sz * 1.5, sz * 0.2, sz),
        data_inicio_prad=today - timedelta(days=365 * 2),
        data_meta_final=today + timedelta(days=365),
        ndvi_atual=Decimal("0.63"), status_semaforo="verde",
    )
    prad_b = AreaPrad(
        id=uuid.uuid4(), imovel_id=imovel.id,
        nome="Talhão B — Reserva Legal", tipo_area="rl", area_ha=round(float(imovel.area_total_ha or 100) * 0.22, 1),
        geom=_offset_polygon(cx, cy, sz * 0.3, -sz * 1.2, sz),
        data_inicio_prad=today - timedelta(days=365 * 3),
        data_meta_final=today + timedelta(days=60),
        ndvi_atual=Decimal("0.42"), status_semaforo="amarelo",
    )
    prad_c = AreaPrad(
        id=uuid.uuid4(), imovel_id=imovel.id,
        nome="Talhão C — Área Degradada", tipo_area="outra", area_ha=round(float(imovel.area_total_ha or 100) * 0.07, 1),
        geom=_offset_polygon(cx, cy, sz * 0.5, sz * 0.8, sz * 0.7),
        data_inicio_prad=today - timedelta(days=365),
        data_meta_final=today + timedelta(days=365 * 2),
        ndvi_atual=Decimal("0.21"), status_semaforo="vermelho",
    )
    db.add_all([prad_a, prad_b, prad_c])
    db.flush()

    # ── 2. NDVI histórico (Acionamento de Gráficos) ──────────────────────────
    ndvi_rows = (
        _ndvi_series(prad_a.id, 0.63, "rising")
        + _ndvi_series(prad_b.id, 0.42, "stable")
        + _ndvi_series(prad_c.id, 0.21, "falling")
    )
    db.add_all(ndvi_rows)

    # ── 3. Alertas (Acionamento de Notificações/Badge) ───────────────────────
    alertas = [
        Alerta(
            id=uuid.uuid4(), imovel_id=imovel.id, area_prad_id=prad_c.id,
            tipo="ndvi", severidade="alta",
            titulo="NDVI em queda — Talhão C",
            descricao="Índice de vegetação caiu por 2 meses consecutivos. Verifique possível pisoteio ou ressecamento.",
            lido=False, criado_em=datetime.now(timezone.utc) - timedelta(days=5),
        ),
        Alerta(
            id=uuid.uuid4(), imovel_id=imovel.id, area_prad_id=prad_b.id,
            tipo="prazo", severidade="media",
            titulo=f"Prazo do PRAD vence em {(prad_b.data_meta_final - today).days} dias",
            descricao="O Talhão B tem prazo de recuperação se encerrando em breve.",
            lido=False, criado_em=datetime.now(timezone.utc) - timedelta(days=2),
        ),
        Alerta(
            id=uuid.uuid4(), imovel_id=imovel.id,
            tipo="foco", severidade="critica",
            titulo="Foco de calor detectado próximo",
            descricao="Satélite AQUA detectou foco de calor a menos de 4 km da área PRAD.",
            lido=False, criado_em=datetime.now(timezone.utc) - timedelta(hours=18),
        ),
    ]
    db.add_all(alertas)

    # ── 4. Licenças (Acionamento da Timeline ESG) ────────────────────────────
    licencas = [
        Licenca(
            id=uuid.uuid4(), imovel_id=imovel.id,
            tipo="asv", numero_documento=f"ASV-{random.randint(10000,99999)}/TO",
            data_emissao=today - timedelta(days=730),
            data_validade=today + timedelta(days=365),
            status="ativo", fonte="SINAFLOR/IBAMA",
            descricao="Autorização de Supressão de Vegetação para abertura de aceiro.",
        ),
        Licenca(
            id=uuid.uuid4(), imovel_id=imovel.id,
            tipo="embargo", numero_documento=f"AI-{random.randint(100000,999999)}",
            data_emissao=today - timedelta(days=1200),
            data_validade=None,
            status="cumprido", fonte="IBAMA/Fiscalização",
            descricao="Auto de infração por supressão irregular de APP. Sanção cumprida com PRAD.",
        ),
        Licenca(
            id=uuid.uuid4(), imovel_id=imovel.id,
            tipo="outro", numero_documento=f"PRAD-{random.randint(1000,9999)}/NATURATINS",
            data_emissao=today - timedelta(days=365 * 2),
            data_validade=today + timedelta(days=365 * 2),
            status="ativo", fonte="NATURATINS",
            descricao="Plano de Recuperação de Áreas Degradadas aprovado pelo órgão estadual.",
        ),
    ]
    db.add_all(licencas)

    db.commit()