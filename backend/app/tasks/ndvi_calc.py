import asyncio
import uuid
from datetime import date, timedelta

from app.core.celery_app import celery_app
from app.core.database import SessionLocal
from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.ndvi import NdviHistorico
from app.services.ndvi_service import calcular_e_salvar_ndvi
from app.utils.geo import wkb_to_geojson


@celery_app.task(name="app.tasks.ndvi_calc.calcular_ndvi", bind=True, max_retries=3)
def calcular_ndvi(self, area_prad_id: str):
    """Calcula NDVI mensal real via Planetary Computer e salva no banco."""
    db = SessionLocal()
    try:
        area = db.get(AreaPrad, uuid.UUID(area_prad_id))
        if not area:
            return

        geojson = wkb_to_geojson(area.geom)
        if not geojson:
            return

        asyncio.run(calcular_e_salvar_ndvi(db, area, geojson))
        _verificar_alerta_ndvi(db, area)

    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)
    finally:
        db.close()


@celery_app.task(name="app.tasks.ndvi_calc.verificar_prazos")
def verificar_prazos():
    """Gera alertas para áreas PRAD com prazo vencendo em menos de 30 dias."""
    db = SessionLocal()
    try:
        limite = date.today() + timedelta(days=30)
        areas = db.query(AreaPrad).filter(
            AreaPrad.data_meta_final != None,
            AreaPrad.data_meta_final <= limite,
            AreaPrad.data_meta_final >= date.today(),
        ).all()

        for area in areas:
            ja_existe = db.query(Alerta).filter(
                Alerta.area_prad_id == area.id,
                Alerta.tipo == "prazo",
                Alerta.lido == False,
            ).first()
            if ja_existe:
                continue

            dias = (area.data_meta_final - date.today()).days
            db.add(Alerta(
                imovel_id=area.imovel_id,
                area_prad_id=area.id,
                tipo="prazo",
                severidade="alta" if dias <= 7 else "media",
                titulo=f"Prazo do PRAD vence em {dias} dias",
                descricao=f"A área '{area.nome}' tem prazo de conclusão em {area.data_meta_final.strftime('%d/%m/%Y')}.",
            ))
        db.commit()
    finally:
        db.close()


def _verificar_alerta_ndvi(db, area: AreaPrad) -> None:
    """Gera alerta se NDVI caiu por 2 meses consecutivos."""
    historico = (
        db.query(NdviHistorico)
        .filter(NdviHistorico.area_prad_id == area.id)
        .order_by(NdviHistorico.data_referencia.desc())
        .limit(3)
        .all()
    )
    if len(historico) < 2:
        return

    if historico[0].ndvi_medio < historico[1].ndvi_medio:
        if len(historico) == 3 and historico[1].ndvi_medio < historico[2].ndvi_medio:
            ja_existe = db.query(Alerta).filter(
                Alerta.area_prad_id == area.id,
                Alerta.tipo == "ndvi",
                Alerta.lido == False,
            ).first()
            if not ja_existe:
                db.add(Alerta(
                    imovel_id=area.imovel_id,
                    area_prad_id=area.id,
                    tipo="ndvi",
                    severidade="alta",
                    titulo="NDVI em queda por 2 meses consecutivos",
                    descricao=f"A área '{area.nome}' apresentou redução de vegetação nos últimos 2 meses.",
                ))
                db.commit()
