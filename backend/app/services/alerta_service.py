"""
Serviço de Domínio para Alertas e Conformidade.

Isola a lógica de negócio (Business Rules) da camada de roteamento (FastAPI).
Responsável por orquestrar a recuperação de notificações ambientais e calcular
dinamicamente a situação legal (status) da propriedade com base na performance
dos projetos de recuperação (PRADs).
"""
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
    """
    Construtor dinâmico de queries para a caixa de entrada de alertas do usuário.
    Garante o particionamento de dados passando a lista autorizada de imóveis (imovel_ids).
    """
    # TODO: Otimização de Query (Evitar Cláusula IN sobrecarregada).
    # O uso do `.in_` funciona perfeitamente para pequenos produtores (ex: 1 a 5 propriedades). 
    # Porém, para grandes cooperativas, passar milhares de UUIDs na query string gerará 
    # ineficiência de parse na Engine do PostgreSQL. A evolução para produção é injetar 
    # o `usuario_id` direto aqui e fazer um JOIN nativo com a tabela Imovel.
    q = db.query(Alerta).filter(Alerta.imovel_id.in_(imovel_ids))

    if tipo:
        q = q.filter(Alerta.tipo == tipo)
    if severidade:
        q = q.filter(Alerta.severidade == severidade)
    if apenas_nao_lidos:
        q = q.filter(Alerta.lido == False)

    return q.order_by(Alerta.criado_em.desc()).limit(limite).all()


def marcar_lido(db: Session, alerta_id: uuid.UUID, imovel_ids: list[uuid.UUID]) -> Optional[Alerta]:
    """
    Sinaliza a ciência (Acknowledgment) do alerta. 
    A validação da tupla (alerta_id + imovel_ids) atua como um Double-Check de segurança 
    para evitar que um usuário mal-intencionado manipule alertas de propriedades de terceiros.
    """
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
    """Retorna o consolidado em inteiro puro para alimentar os badges (Sininho) no Frontend."""
    return db.query(Alerta).filter(
        Alerta.imovel_id.in_(imovel_ids),
        Alerta.lido == False,
    ).count()


def calcular_status_imovel(db: Session, imovel_id: uuid.UUID) -> str:
    """
    Motor de Regras para o Status de Conformidade do Imóvel.
    
    A árvore de decisão avalia a pior condição (Pessimistic Evaluation) entre todos 
    os PRADs vinculados para forçar a regularização por parte do produtor rural:
    - Sem PRADs cadastrados → irregular (não iniciou a regularização)
    - Pelo menos 1 PRAD vermelho → irregular (compromisso ambiental falhou)
    - Pelo menos 1 PRAD amarelo → em_regularizacao (alerta de atraso/desvio)
    - Todos verdes → regular (conformidade ESG alcançada)
    """
    # HACK: Importação inline.
    # Necessária no MVP para quebrar a dependência circular (Circular Import) 
    # com os modelos do SQLAlchemy na inicialização do serviço.
    from app.models.area_prad import AreaPrad

    areas = db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()
    if not areas:
        return "irregular"

    semaforos = [a.status_semaforo for a in areas]
    
    # FIXME: Inconsistência de Regra de Negócio (Débito Técnico).
    # A especificação original exigia: "Também considera alertas críticos ativos".
    # No entanto, a lógica implementada avalia exclusivamente o status dos PRADs.
    # Pós-MVP, adicionar query para validar: `db.query(Alerta).filter(severidade='critica', lido=False).count() > 0`.
    if "vermelho" in semaforos:
        return "irregular"
    if "amarelo" in semaforos:
        return "em_regularizacao"
        
    return "regular"


def sincronizar_status_imovel(db, imovel):
    """
    Sincronizador "Just-In-Time" (Lazy Update).
    Recalcula e persiste a situação do imóvel apenas se houver transição de estado.
    """
    novo = calcular_status_imovel(db, imovel.id)
    
    # Decisão Arquitetural: Economia de I/O de escrita.
    # Validações in-memory (antes do db.commit) evitam abrir transações e 
    # enfileirar comandos de UPDATE inúteis caso a classificação do imóvel permaneça a mesma.
    if imovel.status_regularizacao != novo:
        imovel.status_regularizacao = novo
        db.commit()
        
    return novo