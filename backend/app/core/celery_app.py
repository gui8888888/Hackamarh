"""
Orquestrador de Tarefas Assíncronas e Agendamentos (Mensageria).

Configura o Celery para delegar processamentos pesados (I/O e CPU Bound) 
para workers em background. Esta separação garante que a API (FastAPI) 
permaneça com tempo de resposta sub-segundo para o usuário final, enquanto 
integrações lentas (APIs governamentais e processamento geoespacial) rodam 
em segundo plano.
"""
from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

# HACK: Uso do Redis como Broker e Result Backend simultaneamente.
# Decisão pragmática para simplificar a infraestrutura do MVP (exigindo apenas um contêiner adicional).
# Para o ambiente de produção/escala, a recomendação é separar as responsabilidades:
# adotar RabbitMQ ou AWS SQS como Broker (para entrega garantida e alta resiliência de mensagens) 
# e manter o Redis ou PostgreSQL exclusivamente como Result Backend.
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
    # Segurança e Padronização: A serialização estrita em JSON previne vulnerabilidades 
    # clássicas de execução de código remoto (RCE) associadas ao uso do módulo nativo 'Pickle' no Celery.
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    
    # Contexto de Negócio: O fuso horário foi fixado de acordo com a região de atuação do projeto (Tocantins).
    # Isso garante que as rotinas de agendamento sigam a vida real do produtor,
    # evitando disparos de e-mail e processamento fora do horário comercial local.
    timezone="America/Araguaina",
    enable_utc=True,
    
    # Tabela de Agendamentos (Cron Jobs / Celery Beat)
    beat_schedule={
        "ingerir-focos-calor": {
            "task": "app.tasks.focos_calor.ingerir_focos_calor",
            # Polling a cada 30 minutos: Cadência ideal que equilibra o "frescor" 
            # dos dados de incêndio no dashboard com a economia de banda de rede da API do INPE.
            "schedule": crontab(minute="*/30"),
        },
        "verificar-prazos": {
            "task": "app.tasks.ndvi_calc.verificar_prazos",
            # UX/Negócio: Execução diária às 07:00 da manhã.
            # Consolida os alertas pendentes para que o produtor tenha um status 
            # atualizado da fazenda assim que acessar o sistema no início do expediente.
            "schedule": crontab(hour=7, minute=0),
        },
        "sincronizar-ibama": {
            "task": "app.tasks.sync_ibama.sincronizar_embargos",
            # Decisão Arquitetural (Off-peak processing):
            # A carga de embargos envolve baixar e iterar sobre milhares de linhas de CSV.
            # Agendar para segunda-feira às 03:00 da madrugada utiliza a janela de menor tráfego
            # do banco de dados, evitando "table locks" e degradação de performance na API pública.
            "schedule": crontab(day_of_week=1, hour=3, minute=0),
        },
    },
)