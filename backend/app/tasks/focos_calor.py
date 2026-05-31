"""
Serviço de Ingestão Contínua e Geoprocessamento de Focos de Calor (ETL).

Responsável por consumir os dados abertos do INPE Queimadas (via CSV), 
filtrar o domínio espacial (Tocantins) e atuar como um "Radar de Prevenção".
Cruza automaticamente novos focos de incêndio com as áreas de recuperação (PRADs)
dos clientes, gerando alertas proativos para mitigar perdas de biomassa.
"""
import csv
import io
from datetime import datetime, timezone

import httpx
from sqlalchemy import text

from app.core.celery_app import celery_app
from app.core.database import SessionLocal
from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.foco_calor import FocoCalor
from app.models.imovel import Imovel

# Decisão Arquitetural: Filtragem na Fonte (Source Filtering).
# Passar `estado_id=17` diretamente na URL reduz drasticamente o payload do CSV
# trafegado pela rede, economizando banda e memória (de todo o Brasil para apenas o TO).
INPE_CSV_URL = "https://queimadas.dgi.inpe.br/api/focos/csv/?pais_id=33&estado_id=17"
IBGE_TO = 17


@celery_app.task(name="app.tasks.focos_calor.ingerir_focos_calor")
def ingerir_focos_calor():
    """
    Pipeline principal de ETL (Extract, Transform, Load) dos focos de calor.
    Executado em background via Celery Beat para não onerar a API pública.
    """
    db = SessionLocal()
    try:
        focos = _baixar_focos_inpe()
        novos = 0
        
        # FIXME: Gargalo de Performance (N+1 Queries e Ausência de UPSERT).
        # Fazer um `db.query().first()` seguido de `db.add()` dentro de um loop para
        # cada linha de um CSV é letal em produção. Isso gera milhares de transações individuais.
        # Pós-MVP: Migrar para um Bulk Insert usando `INSERT ... ON CONFLICT DO NOTHING`
        # nativo do PostgreSQL, permitindo a ingestão de milhares de pontos em milissegundos.
        for foco in focos:
            existente = db.query(FocoCalor).filter(
                FocoCalor.data_hora == foco["data_hora"],
                FocoCalor.satelite == foco["satelite"],
                # Validação espacial de duplicidade no PostGIS
                text(f"ST_Equals(geom_ponto, ST_SetSRID(ST_MakePoint({foco['lon']}, {foco['lat']}), 4326))")
            ).first()
            
            if existente:
                continue

            registro = FocoCalor(
                geom_ponto=f"SRID=4326;POINT({foco['lon']} {foco['lat']})",
                data_hora=foco["data_hora"],
                satelite=foco["satelite"],
            )
            db.add(registro)
            db.flush()
            novos += 1

            # Engine de Regras Espaciais: Valida ameaças em um raio de 5km
            _gerar_alertas_proximidade(db, foco["lat"], foco["lon"], foco["data_hora"])

        db.commit()
        return {"focos_importados": novos}
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()


def _baixar_focos_inpe() -> list[dict]:
    """
    Realiza o download e o parsing defensivo do CSV governamental.
    """
    focos = []
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(INPE_CSV_URL)
            if resp.status_code != 200:
                return []

        reader = csv.DictReader(io.StringIO(resp.text))
        for row in reader:
            try:
                # Normalização tolerante a mudanças de cabeçalho do INPE
                lat = float(row.get("lat") or row.get("latitude") or 0)
                lon = float(row.get("lon") or row.get("longitude") or 0)
                if lat == 0 and lon == 0:
                    continue

                data_str = row.get("datahora") or row.get("data_hora") or row.get("data") or ""
                try:
                    if "T" in data_str:
                        data_hora = datetime.fromisoformat(data_str).replace(tzinfo=timezone.utc)
                    else:
                        data_hora = datetime.strptime(data_str[:16], "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
                except Exception:
                    data_hora = datetime.now(timezone.utc)

                satelite = row.get("satelite") or row.get("satellite") or "UNKNOWN"
                focos.append({"lat": lat, "lon": lon, "data_hora": data_hora, "satelite": satelite})
            except (ValueError, KeyError):
                continue
    except Exception:
        # TODO: Falta de Observabilidade em Silenciamento de Erros.
        # Capturar uma exceção genérica e dar `pass` mascara falhas de rede crônicas
        # ou mudanças de contrato na API do INPE. Pós-MVP, adicionar `logger.error`
        # e notificação para a equipe de SRE.
        pass
        
    return focos


def _gerar_alertas_proximidade(db, lat: float, lon: float, data_hora: datetime) -> None:
    """
    Identifica propriedades ameaçadas pelo fogo utilizando análise espacial de vizinhança.
    """
    # Decisão Matemática/Espacial Avançada (ST_Transform):
    # O sistema armazena geometrias em graus decimais (SRID 4326). Medir distância em graus
    # é impreciso porque a largura da longitude varia conforme a latitude.
    # Transformar para SRID 3857 (Web Mercator) durante a query converte a unidade para METROS,
    # permitindo a conversão precisa para quilômetros (/ 1000.0) e o uso do buffer de 5000 metros.
    resultado = db.execute(
        text("""
            SELECT ap.id, ap.imovel_id, ap.nome,
                   ST_Distance(
                       ST_Transform(ap.geom, 3857),
                       ST_Transform(ST_SetSRID(ST_MakePoint(:lon, :lat), 4326), 3857)
                   ) / 1000.0 as distancia_km
            FROM areas_prad ap
            WHERE ST_DWithin(
                ST_Transform(ap.geom, 3857),
                ST_Transform(ST_SetSRID(ST_MakePoint(:lon, :lat), 4326), 3857),
                5000
            )
        """),
        {"lat": lat, "lon": lon},
    ).fetchall()

    for row in resultado:
        area_prad_id, imovel_id, nome_area, distancia_km = row

        # Prevenção de Spam de Alertas (Debouncing Lógico)
        ja_existe = db.query(Alerta).filter(
            Alerta.area_prad_id == area_prad_id,
            Alerta.tipo == "foco",
            Alerta.lido == False,
        ).first()
        if ja_existe:
            continue

        # Matriz de Risco: Classificação baseada em proximidade física imediata
        severidade = "critica" if distancia_km < 1 else ("alta" if distancia_km < 3 else "media")
        
        db.add(Alerta(
            imovel_id=imovel_id,
            area_prad_id=area_prad_id,
            tipo="foco",
            severidade=severidade,
            titulo=f"Foco de incêndio a {distancia_km:.1f} km da área PRAD",
            descricao=(
                f"Detectado foco de calor a {distancia_km:.1f} km da área '{nome_area}' "
                f"em {data_hora.strftime('%d/%m/%Y %H:%M')} UTC."
            ),
            geom_ponto=f"SRID=4326;POINT({lon} {lat})",
        ))