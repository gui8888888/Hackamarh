from app.core.celery_app import celery_app


@celery_app.task(name="app.tasks.focos_calor.ingerir_focos_calor")
def ingerir_focos_calor():
    """Baixa CSV de focos de calor do INPE, filtra Tocantins e cruza com áreas PRAD."""
    pass
