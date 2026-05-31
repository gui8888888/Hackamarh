"""
Agregador Principal de Rotas (API Gateway Interno) - Versão 1.

Este módulo centraliza e expõe todos os domínios da aplicação sob o prefixo `/api/v1`.
A decisão arquitetural de iniciar o MVP já com versionamento explícito (v1) é vital 
para garantir a retrocompatibilidade futura. Quando o contrato de dados evoluir,
especialmente se houver um aplicativo Mobile (onde não controlamos a atualização do cliente),
poderemos lançar a v2 sem quebrar o ecossistema existente.
"""
from fastapi import APIRouter

from app.api.v1.endpoints import (
    alertas, 
    auth, 
    evidencias, 
    imoveis, 
    licencas, 
    mapa, 
    prad, 
    relatorio, 
    transparencia
)

router = APIRouter(prefix="/api/v1")

# TODO: Observabilidade e Probes de Infraestrutura (Healthcheck).
# Pós-MVP, é mandatório criar um endpoint `/health` e `/ready` na raiz deste router.
# Orquestradores como Kubernetes (K8s) ou balanceadores de carga (AWS ALB) precisam 
# dessas rotas leves para saber se o contêiner está saudável e liberar o tráfego.

# =============================================================================
# IAM (Identity and Access Management)
# =============================================================================
router.include_router(auth.router)

# =============================================================================
# Core Domain (Gestão do Produtor Rural e Conformidade)
# =============================================================================
router.include_router(imoveis.router)
router.include_router(prad.router)
router.include_router(evidencias.router)

# =============================================================================
# Compliance, Notificações e Relatórios
# =============================================================================
router.include_router(alertas.router)
router.include_router(licencas.router)
router.include_router(relatorio.router)

# =============================================================================
# Open Data e Transparência (Rotas Públicas de Alto Tráfego)
# =============================================================================
# TODO: Proteção de Borda e Rate Limiting.
# Os domínios 'mapa' e 'transparencia' são acessíveis sem token (públicos).
# Para a próxima fase, deve-se injetar uma dependência de Rate Limit global 
# (ex: biblioteca slowapi com Redis) especificamente nestes routers para prevenir 
# ataques de negação de serviço (DDoS) ou Web Scraping excessivo de dados governamentais.
router.include_router(mapa.router)
router.include_router(transparencia.router)