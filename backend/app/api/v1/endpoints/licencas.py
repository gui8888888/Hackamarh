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
from app.services.mapbiomas_service import buscar_alertas_desmatamento

router = APIRouter(tags=["licencas"])


def _get_imovel_or_404(db: Session, imovel_id: uuid.UUID, usuario_id: uuid.UUID) -> Imovel:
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
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)

    # Sincroniza dados frescos do IBAMA em tempo real (com cache implícito via DB)
    _sincronizar_se_vazio(db, imovel)

    licencas = db.query(Licenca).filter(Licenca.imovel_id == imovel_id).order_by(Licenca.data_emissao.desc()).all()

    embargos_ativos = sum(1 for l in licencas if l.tipo == "embargo" and l.status == "ativo")
    autos_ativos = sum(1 for l in licencas if l.tipo == "auto" and l.status == "ativo")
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

    # Atualiza status no imóvel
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
    imovel = _get_imovel_or_404(db, imovel_id, current_user.id)
    eventos: list[TimelineEventoResponse] = []

    # Licenças e embargos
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

    # Alertas do imóvel
    alertas = db.query(Alerta).filter(Alerta.imovel_id == imovel_id).all()
    for a in alertas:
        eventos.append(TimelineEventoResponse(
            data=a.criado_em.date() if a.criado_em else date.today(),
            tipo=a.tipo,
            titulo=a.titulo,
            descricao=a.descricao,
            severidade=a.severidade,
        ))

    # Áreas PRAD cadastradas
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

    eventos.sort(key=lambda e: e.data, reverse=True)
    return eventos


def _sincronizar_se_vazio(db: Session, imovel: Imovel) -> None:
    """Busca dados do IBAMA na primeira vez que o imóvel é consultado."""
    ja_tem = db.query(Licenca).filter(Licenca.imovel_id == imovel.id).first()
    if ja_tem:
        return

    registros = buscar_embargos_por_car(imovel.codigo_car)
    registros += buscar_autos_por_car(imovel.codigo_car)

    for r in registros:
        db.add(Licenca(imovel_id=imovel.id, **{k: v for k, v in r.items() if k != "geom"}))

    if registros:
        db.commit()
