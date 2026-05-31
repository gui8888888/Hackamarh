"""
Ponto de entrada (Bootstrap) da API Hackamarh.

Configura o ciclo de vida da aplicação (Lifespan), políticas de segurança (CORS) 
e a montagem do roteador central da API v1.
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router
from app.core.config import settings
from app.core.database import SessionLocal, enable_postgis


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Gerencia o ciclo de vida da aplicação (Startup/Shutdown).
    
    Decisão Arquitetural: O 'enable_postgis' é executado no momento em que a API
    subir. Isso garante que, mesmo que o banco seja zerado ou reiniciado, o 
    suporte a geometrias espaciais seja garantido antes da primeira requisição 
    ser processada.
    """
    db = SessionLocal()
    try:
        enable_postgis(db)
    finally:
        db.close()
    yield
    # Shutdown: Aqui poderíamos fechar conexões com pools de Redis ou 
    # cancelar tarefas pendentes do Celery, se necessário.


app = FastAPI(
    title="Hackamarh — Monitoramento de Áreas Degradadas",
    description="Sistema de rastreabilidade e monitoramento de áreas degradadas (PRAD) no Tocantins",
    version="0.1.0",
    lifespan=lifespan,
)

# Configuração de Cross-Origin Resource Sharing (CORS).
# O uso de `settings.allowed_origins_list` (carregada via Pydantic) é uma prática de 
# segurança fundamental que evita o acesso de origens não autorizadas, prevenindo
# exploração por parte de domínios maliciosos que tentem consumir a API via browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Monta o roteador centralizado. A modularização em /api/v1 prepara o terreno
# para versionamento futuro sem quebra de contrato para clientes Mobile.
app.include_router(router)


@app.get("/health", tags=["system"])
def health():
    """
    Endpoint de observabilidade para orquestradores (K8s/Docker/AWS).
    
    Decisão de DevOps: Prover um endpoint de 'liveness' leve é essencial para que 
    o balanceador de carga saiba se a aplicação está viva e pronta para receber tráfego, 
    evitando que o sistema tente rotear requisições para um contêiner travado.
    """
    return {"status": "ok", "version": "0.1.0"}