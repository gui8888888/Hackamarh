"""
Ingestão de focos de calor do INPE Queimadas.
Baixa CSV 10min, filtra Tocantins (geocódigo 17), cruza com áreas PRAD no raio de 5km.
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

# CSV de focos ativos (últimas 48h)
INPE_CSV_URL = "https://queimadas.dgi.inpe.br/api/focos/csv/?pais_id=33&estado_id=17"
IBGE_TO = 17  # Estado Tocantins


@celery_app.task(name="app.tasks.focos_calor.ingerir_focos_calor")
def ingerir_focos_calor():
    """Baixa CSV de focos de calor do INPE, filtra Tocantins e cruza com áreas PRAD."""
    db = SessionLocal()
    try:
        focos = _baixar_focos_inpe()
        novos = 0
        for foco in focos:
            existente = db.query(FocoCalor).filter(
                FocoCalor.data_hora == foco["data_hora"],
                FocoCalor.satelite == foco["satelite"],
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

            # Cruza com áreas PRAD no raio de 5km
            _gerar_alertas_proximidade(db, foco["lat"], foco["lon"], foco["data_hora"])

        db.commit()
        return {"focos_importados": novos}
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()


def _baixar_focos_inpe() -> list[dict]:
    """Baixa e parseia o CSV do INPE Queimadas."""
    focos = []
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(INPE_CSV_URL)
            if resp.status_code != 200:
                return []

        reader = csv.DictReader(io.StringIO(resp.text))
        for row in reader:
            try:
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
        pass
    return focos


def _gerar_alertas_proximidade(db, lat: float, lon: float, data_hora: datetime) -> None:
    """Gera alerta se o foco estiver a menos de 5km de uma área PRAD."""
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

        ja_existe = db.query(Alerta).filter(
            Alerta.area_prad_id == area_prad_id,
            Alerta.tipo == "foco",
            Alerta.lido == False,
        ).first()
        if ja_existe:
            continue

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
