from fastapi import APIRouter

from app.api.v1.endpoints import alertas, auth, imoveis, licencas, mapa, prad

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router)
router.include_router(imoveis.router)
router.include_router(prad.router)
router.include_router(alertas.router)
router.include_router(licencas.router)
router.include_router(mapa.router)
