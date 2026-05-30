from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router
from app.core.config import settings
from app.core.database import SessionLocal, enable_postgis


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    try:
        enable_postgis(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Hackamarh — Monitoramento de Áreas Degradadas",
    description="Sistema de rastreabilidade de áreas degradadas do Tocantins",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/health")
def health():
    return {"status": "ok"}
