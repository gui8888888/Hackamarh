import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.imovel import Imovel
from app.models.usuario import Usuario
from app.schemas.alerta import AlertaResponse, AlertaResumoResponse
from app.services.alerta_service import contar_nao_lidos, listar_alertas, marcar_lido

router = APIRouter(prefix="/alertas", tags=["alertas"])


def _imovel_ids_do_usuario(db: Session, usuario_id: uuid.UUID) -> list[uuid.UUID]:
    return [i.id for i in db.query(Imovel.id).filter(Imovel.usuario_id == usuario_id).all()]


@router.get("", response_model=AlertaResumoResponse)
def listar(
    tipo: Optional[str] = Query(None, description="ndvi|foco|prazo|desmat"),
    severidade: Optional[str] = Query(None, description="baixa|media|alta|critica"),
    apenas_nao_lidos: bool = Query(False),
    limite: int = Query(50, le=200),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    ids = _imovel_ids_do_usuario(db, current_user.id)
    alertas = listar_alertas(db, ids, tipo=tipo, severidade=severidade,
                              apenas_nao_lidos=apenas_nao_lidos, limite=limite)
    nao_lidos = contar_nao_lidos(db, ids)
    return AlertaResumoResponse(total=len(alertas), nao_lidos=nao_lidos, alertas=alertas)


@router.patch("/{alerta_id}/lido", response_model=AlertaResponse)
def marcar_como_lido(
    alerta_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    ids = _imovel_ids_do_usuario(db, current_user.id)
    alerta = marcar_lido(db, alerta_id, ids)
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta não encontrado")
    return alerta
