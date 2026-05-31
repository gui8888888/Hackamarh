"""
Tarefas Assíncronas (Workers) de Monitoramento e Conformidade.

Este módulo encapsula as rotinas pesadas (Heavy-lifting) da aplicação.
Executa o processamento de imagens de satélite sob demanda e roda verificações
agendadas (Cron Jobs) para garantir que o produtor rural seja avisado proativamente 
sobre o vencimento de prazos e degradações na sua propriedade.
"""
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


# Decisão de Resiliência: O `max_retries=3` e `countdown=60` protegem a aplicação 
# contra instabilidades da API do Planetary Computer (Microsoft) ou Throttling (Limite de Taxa).
# Se a API externa falhar, a task volta para a fila e tenta novamente após 1 minuto.
@celery_app.task(name="app.tasks.ndvi_calc.calcular_ndvi", bind=True, max_retries=3)
def calcular_ndvi(self, area_prad_id: str):
    """
    Orquestrador de cálculo de biomassa (NDVI).
    É disparado imediatamente após o usuário desenhar um novo PRAD no frontend.
    """
    db = SessionLocal()
    try:
        area = db.get(AreaPrad, uuid.UUID(area_prad_id))
        if not area:
            return

        geojson = wkb_to_geojson(area.geom)
        if not geojson:
            return

        # HACK: Ponte Síncrono/Assíncrono (Sync-to-Async Bridge).
        # O Celery (nativamente) opera de forma síncrona e bloqueante, enquanto nosso 
        # serviço de NDVI utiliza `httpx.AsyncClient` para otimizar conexões web.
        # O `asyncio.run()` é utilizado aqui para criar um Event Loop isolado e permitir
        # a execução da corrotina. Pós-MVP, avaliar o uso de um broker nativamente async 
        # (como o Aio-Pika + FastStream) para evitar o bloqueio da thread do worker.
        asyncio.run(calcular_e_salvar_ndvi(db, area, geojson))
        
        # Valida se os dados recém-processados indicam degradação.
        _verificar_alerta_ndvi(db, area)

    except Exception as exc:
        # Se ocorrer falha de I/O ou rede, relança a exceção delegando o retry ao Celery.
        raise self.retry(exc=exc, countdown=60)
    finally:
        db.close()


@celery_app.task(name="app.tasks.ndvi_calc.verificar_prazos")
def verificar_prazos():
    """
    Monitor Proativo de Compliance (Executado via Celery Beat).
    Varre o banco de dados diariamente buscando projetos de recuperação (PRADs) 
    cujos prazos legais acordados com o órgão ambiental estejam prestes a estourar.
    """
    db = SessionLocal()
    try:
        # Janela de alerta: 30 dias. Suficiente para o produtor tomar providências 
        # (ex: justificar o atraso ou pedir prorrogação no órgão ambiental).
        limite = date.today() + timedelta(days=30)
        areas = db.query(AreaPrad).filter(
            AreaPrad.data_meta_final != None,
            AreaPrad.data_meta_final <= limite,
            AreaPrad.data_meta_final >= date.today(),
        ).all()

        # TODO: Anti-Pattern N+1 Queries na Inserção de Alertas.
        # A validação se o alerta "já_existe" está dentro do loop. Se 1000 áreas
        # vencerem no mesmo dia, o sistema fará 1000 queries individuais.
        # A otimização futura deve buscar todos os alertas não lidos de uma vez, 
        # indexar em um dicionário de Python (Hash Map) e fazer o filtro in-memory.
        for area in areas:
            ja_existe = db.query(Alerta).filter(
                Alerta.area_prad_id == area.id,
                Alerta.tipo == "prazo",
                Alerta.lido == False,
            ).first()
            if ja_existe:
                continue

            dias = (area.data_meta_final - date.today()).days
            
            # Matriz de Urgência: Transição de status conforme a data se aproxima.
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
    """
    Motor de Regras para Identificação de Degradação (Tendência de Queda).
    
    Contexto de Negócio: O NDVI é muito sensível a ruídos atmosféricos (ex: nuvens esparsas)
    ou eventos normais (ex: transição de estação chuvosa para seca). Avaliar a queda 
    em apenas um mês gera falsos positivos (Spam de Alertas). 
    A regra de "2 meses consecutivos" atesta matematicamente uma tendência real 
    de perda de biomassa (ex: invasão de gado, incêndio prévio ou desmatamento).
    """
    historico = (
        db.query(NdviHistorico)
        .filter(NdviHistorico.area_prad_id == area.id)
        .order_by(NdviHistorico.data_referencia.desc())
        .limit(3)
        .all()
    )
    
    if len(historico) < 2:
        return

    # Compara a medição atual [0] com o mês anterior [1]
    if historico[0].ndvi_medio < historico[1].ndvi_medio:
        # Confirma a tendência validando o mês anterior [1] com o atrasado [2]
        if len(historico) == 3 and historico[1].ndvi_medio < historico[2].ndvi_medio:
            
            # Debouncing: Não cria o mesmo alerta de degradação se o produtor ainda
            # não tomou ciência do aviso anterior (lido == False).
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