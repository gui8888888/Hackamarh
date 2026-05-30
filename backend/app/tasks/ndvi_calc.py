from app.core.celery_app import celery_app


@celery_app.task(name="app.tasks.ndvi_calc.calcular_ndvi")
def calcular_ndvi(area_prad_id: str):
    """Calcula NDVI mensal de uma área PRAD via Google Earth Engine."""
    pass


@celery_app.task(name="app.tasks.ndvi_calc.verificar_prazos")
def verificar_prazos():
    """Gera alertas para áreas PRAD com prazo vencendo em menos de 30 dias."""
    pass
