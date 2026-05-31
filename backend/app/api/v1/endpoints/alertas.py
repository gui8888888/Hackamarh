"""
Endpoints de gestão de alertas ambientais.

Atua como o hub de notificações para o frontend (sininho/dashboard), 
expondo os alertas gerados de forma assíncrona pelo motor de regras de negócio 
(ex: quedas bruscas de NDVI, focos de calor do INPE, prazos de PRAD vencendo).
Garante o isolamento de locatário (Tenant Isolation), assegurando que usuários
só tenham acesso a alertas de seus próprios imóveis.
"""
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
    """
    Recupera a lista de IDs dos imóveis vinculados ao usuário logado.
    Utilizado como mecanismo manual de Row-Level Security para evitar 
    vulnerabilidades de IDOR (Insecure Direct Object Reference).
    """
    # HACK: Carregar IDs em memória (lista do Python) para usar com cláusulas 'IN' 
    # no SQLAlchemy funciona bem para o MVP, pois o produtor rural médio possui poucos imóveis.
    # Para escala de produção (ex: grandes cooperativas), essa lógica deve ser substituída 
    # por JOINs diretamente nas queries de 'alerta_service' para evitar sobrecarga de RAM.
    return [i.id for i in db.query(Imovel.id).filter(Imovel.usuario_id == usuario_id).all()]


@router.get("", response_model=AlertaResumoResponse)
def listar(
    tipo: Optional[str] = Query(None, description="ndvi|foco|prazo|desmat"),
    severidade: Optional[str] = Query(None, description="baixa|media|alta|critica"),
    apenas_nao_lidos: bool = Query(False),
    imovel_id: Optional[uuid.UUID] = Query(None),
    limite: int = Query(50, le=200),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Lista os alertas consolidados do usuário com suporte a paginação e filtros dinâmicos.
    
    A resposta agrupa a contagem de não lidos (badge do frontend) e a lista de alertas
    em uma única chamada de rede para otimizar o tempo de carregamento do dashboard principal.
    """
    ids = _imovel_ids_do_usuario(db, current_user.id)
    
    if imovel_id:
        # TODO: Refatorar este filtro em memória. Atualmente, se o usuário passar um imovel_id,
        # estamos filtrando a lista do Python em vez de aplicar um "AND imovel_id = X" no banco de dados.
        ids = [i for i in ids if i == imovel_id]
        
    alertas = listar_alertas(
        db, 
        ids, 
        tipo=tipo, 
        severidade=severidade,
        apenas_nao_lidos=apenas_nao_lidos, 
        limite=limite
    )
    
    nao_lidos = contar_nao_lidos(db, ids)
    return AlertaResumoResponse(total=len(alertas), nao_lidos=nao_lidos, alertas=alertas)


@router.patch("/{alerta_id}/lido", response_model=AlertaResponse)
def marcar_como_lido(
    alerta_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Sinaliza a ciência de um alerta ambiental específico pelo usuário (Acknowledgment).
    Essa ação é auditável e não pode ser revertida no MVP.
    """
    # A lista de IDs atua como o validador de permissão: o serviço só atualizará 
    # o alerta se ele pertencer a um dos imóveis desta lista.
    ids = _imovel_ids_do_usuario(db, current_user.id)
    
    alerta = marcar_lido(db, alerta_id, ids)
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta não encontrado")
        
    return alerta