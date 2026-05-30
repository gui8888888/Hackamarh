from fastapi import APIRouter

from app.api.v1.endpoints import auth, imoveis, prad

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router)
router.include_router(imoveis.router)
router.include_router(prad.router)
