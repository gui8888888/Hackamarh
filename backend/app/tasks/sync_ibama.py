from app.core.celery_app import celery_app


@celery_app.task(name="app.tasks.sync_ibama.sincronizar_embargos")
def sincronizar_embargos():
    """Sincroniza embargos e autos de infração do IBAMA via CKAN."""
    pass
