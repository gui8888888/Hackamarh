"""
Módulo de Conformidade Ambiental (Compliance) e Histórico.

Centraliza a verificação do status legal da propriedade rural frente aos 
órgãos fiscalizadores (IBAMA). Fornece uma visão unificada (Timeline) de 
todos os eventos ambientais do imóvel para facilitar auditorias, adequação 
ESG e processos de crédito rural.
"""
import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.licenca import Licenca
from app.models.usuario import Usuario
from app.schemas.licenca import (
    LicencaResponse,
    StatusRegularizacaoResponse,
    TimelineEventoResponse,
)
from app.services.ibama_service import buscar_autos_por_car, buscar_embargos_por_car

# FIXME: Import não utilizado no MVP. 
# A integração com o MapBiomas para alertas de desmatamento foi mapeada para a 
# próxima release, mas o serviço já foi construído. Pós-MVP, ativá-lo na Timeline.
from app.services.mapbiomas_service import buscar_alertas_desmatamento

router = APIRouter(tags=["licencas"])


def _get_imovel_or_404(db: Session, imovel_id: uuid.UUID, usuario_id: uuid.UUID) -> Imovel:
    """
    Validador de Tenant Isolation. Assegura que o produtor só tenha acesso aos 
    dados legais/embargos das suas próprias propriedades.
    """
    imovel = db.query(Imovel).filter(
        Imovel.id == imovel_id,
        Imovel.usuario_id == usuario_id,
    ).first()
    if not imovel:
        raise HTTPException(status_code=404, detail="Imóvel não encontrado")
    return imovel


@router.get("/imoveis/{imovel_id}/licencas", response_model=StatusRegularizacaoResponse)
def listar_licencas(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Calcula o score/status de regularização do imóvel com base nos embargos 
    ativos e nos alertas internos não mitigados.
    """
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)

    # HACK: Estratégia de "Lazy Loading" (Sincronização Just-In-Time).
    # O MVP faz a requisição à API do IBAMA síncronamente no primeiro acesso. 
    # Em produção, chamadas externas em tempo de request geram timeout. O ideal é 
    # delegar para um worker background (Celery/SQS) ativado no momento do cadastro do imóvel.
    _sincronizar_se_vazio(db, imovel)

    licencas = db.query(Licenca).filter(Licenca.imovel_id == imovel_id).order_by(Licenca.data_emissao.desc()).all()

    embargos_ativos = sum(1 for l in licencas if l.tipo == "embargo" and l.status == "ativo")
    autos_ativos = sum(1 for l in licencas if l.tipo == "auto" and l.status == "ativo")
    
    # Decisão de Negócio: Alertas não lidos impactam diretamente o status de compliance.
    # Exige que o usuário entre no sistema e tome ciência (acknowledge) do problema ambiental.
    alertas_nao_lidos = db.query(Alerta).filter(
        Alerta.imovel_id == imovel_id,
        Alerta.lido == False,
    ).count()

    if embargos_ativos > 0 or autos_ativos > 0:
        status = "irregular"
        resumo = f"{embargos_ativos} embargo(s) e {autos_ativos} auto(s) ativos."
    elif alertas_nao_lidos > 0:
        status = "em_reg"
        resumo = "Propriedade com alertas pendentes, acompanhamento necessário."
    else:
        status = "regular"
        resumo = "Nenhuma pendência ativa encontrada."

    # FIXME: Side-Effect em Rota GET.
    # Modificar o estado do banco (commit) em uma requisição de leitura fere a idempotência REST.
    # Mantido para o MVP por simplicidade na atualização do dashboard, mas deve ser refatorado.
    imovel.status_regularizacao = status
    db.commit()

    return StatusRegularizacaoResponse(
        status=status,
        resumo=resumo,
        total_embargos_ativos=embargos_ativos,
        total_autos_ativos=autos_ativos,
        total_alertas_nao_lidos=alertas_nao_lidos,
        licencas=[LicencaResponse.model_validate(l) for l in licencas],
    )


@router.get("/imoveis/{imovel_id}/timeline", response_model=list[TimelineEventoResponse])
def timeline_eventos(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Constrói uma linha do tempo unificada das ocorrências do imóvel.
    Padrão Aggregator/BFF: Combina Licenças, Alertas e PRADs em um único payload 
    para desenhar o histórico ESG no frontend sem demandar múltiplas requisições.
    """
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)
    eventos: list[TimelineEventoResponse] = []

    # TODO: Otimização de Agregação (UNION no SQL vs Memória em Python).
    # O modelo atual carrega as 3 tabelas inteiras para a RAM da API e as funde/ordena.
    # Conforme o histórico do produtor crescer, isso causará lentidão e alto uso de CPU.
    # Para escalabilidade, converter esta agregação em uma única query SQL usando `UNION ALL`.
    
    # 1. Agrega Licenças e Embargos
    licencas = db.query(Licenca).filter(Licenca.imovel_id == imovel_id).all()
    for l in licencas:
        tipo_label = {"embargo": "Embargo IBAMA", "auto": "Auto de Infração", "asv": "Autorização (ASV)", "outro": "Licença"}.get(l.tipo, l.tipo)
        eventos.append(TimelineEventoResponse(
            data=l.data_emissao,
            tipo=l.tipo,
            titulo=tipo_label + (f" — {l.numero_documento}" if l.numero_documento else ""),
            descricao=l.descricao,
            severidade="alta" if l.tipo in ("embargo", "auto") else "baixa",
        ))

    # 2. Agrega Alertas Ambientais (NDVI, Focos de Calor)
    alertas = db.query(Alerta).filter(Alerta.imovel_id == imovel_id).all()
    for a in alertas:
        eventos.append(TimelineEventoResponse(
            data=a.criado_em.date() if a.criado_em else date.today(),
            tipo=a.tipo,
            titulo=a.titulo,
            descricao=a.descricao,
            severidade=a.severidade,
        ))

    # 3. Agrega Projetos de Recuperação (PRAD)
    areas = db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()
    for area in areas:
        if area.data_inicio_prad:
            eventos.append(TimelineEventoResponse(
                data=area.data_inicio_prad,
                tipo="prad",
                titulo=f"PRAD iniciado — {area.nome}",
                descricao=f"Área de {area.area_ha} ha, meta: {area.data_meta_final.strftime('%d/%m/%Y') if area.data_meta_final else 'não definida'}",
                severidade="baixa",
            ))

    # Ordenação decrescente em memória
    eventos.sort(key=lambda e: e.data, reverse=True)
    return eventos


def _sincronizar_se_vazio(db: Session, imovel: Imovel) -> None:
    """
    Busca dados do IBAMA atuando como cache passivo (Populate on Demand).
    Se o banco já possui licenças, assume-se que a sincronização inicial já ocorreu.
    """
    ja_tem = db.query(Licenca).filter(Licenca.imovel_id == imovel.id).first()
    if ja_tem:
        return

    registros = buscar_embargos_por_car(imovel.codigo_car)
    registros += buscar_autos_por_car(imovel.codigo_car)

    # TODO: Persistência de Geometrias de Embargos.
    # O MVP descarta ativamente a geometria ("geom") do IBAMA para economizar storage,
    # focando apenas nos metadados da infração. Pós-MVP, armazenar a geometria permitirá
    # plotar no mapa exatamente onde ocorreu a infração dentro do polígono da fazenda.
    for r in registros:
        db.add(Licenca(imovel_id=imovel.id, **{k: v for k, v in r.items() if k != "geom"}))

    if registros:
        db.commit()