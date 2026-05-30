import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.models.alerta import Alerta


def listar_alertas(
    db: Session,
    imovel_ids: list[uuid.UUID],
    tipo: Optional[str] = None,
    severidade: Optional[str] = None,
    apenas_nao_lidos: bool = False,
    limite: int = 50,
) -> list[Alerta]:
    q = db.query(Alerta).filter(Alerta.imovel_id.in_(imovel_ids))

    if tipo:
        q = q.filter(Alerta.tipo == tipo)
    if severidade:
        q = q.filter(Alerta.severidade == severidade)
    if apenas_nao_lidos:
        q = q.filter(Alerta.lido == False)

    return q.order_by(Alerta.criado_em.desc()).limit(limite).all()


def marcar_lido(db: Session, alerta_id: uuid.UUID, imovel_ids: list[uuid.UUID]) -> Optional[Alerta]:
    alerta = db.query(Alerta).filter(
        Alerta.id == alerta_id,
        Alerta.imovel_id.in_(imovel_ids),
    ).first()
    if not alerta:
        return None
    alerta.lido = True
    db.commit()
    db.refresh(alerta)
    return alerta


def contar_nao_lidos(db: Session, imovel_ids: list[uuid.UUID]) -> int:
    return db.query(Alerta).filter(
        Alerta.imovel_id.in_(imovel_ids),
        Alerta.lido == False,
    ).count()
