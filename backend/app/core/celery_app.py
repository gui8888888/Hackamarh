from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

celery_app = Celery(
    "hackamarh",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=[
        "app.tasks.focos_calor",
        "app.tasks.ndvi_calc",
        "app.tasks.sync_ibama",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="America/Araguaina",
    enable_utc=True,
    beat_schedule={
        "ingerir-focos-calor": {
            "task": "app.tasks.focos_calor.ingerir_focos_calor",
            "schedule": crontab(minute="*/30"),
        },
        "verificar-prazos": {
            "task": "app.tasks.ndvi_calc.verificar_prazos",
            "schedule": crontab(hour=7, minute=0),
        },
        "sincronizar-ibama": {
            "task": "app.tasks.sync_ibama.sincronizar_embargos",
            "schedule": crontab(day_of_week=1, hour=3, minute=0),
        },
    },
)
