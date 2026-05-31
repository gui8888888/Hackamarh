"""
Motor de Geração de Relatórios de Conformidade Ambiental (Dossiê ESG).

Consolida as informações de geolocalização, índices de biomassa (NDVI), pendências
legais e histórico em um documento estático. 
Contexto de Negócio: Essencial para o setor do agronegócio, pois permite que o produtor
baixe o dossiê para apresentar offline em agências bancárias (para liberação de 
crédito rural) ou durante vistorias físicas onde não há cobertura de internet.
"""
import io
import uuid
from datetime import date

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.alerta import Alerta
from app.models.area_prad import AreaPrad
from app.models.imovel import Imovel
from app.models.licenca import Licenca
from app.models.ndvi import NdviHistorico
from app.models.usuario import Usuario

router = APIRouter(tags=["relatorio"])

COR_VERDE    = colors.HexColor("#16a34a")
COR_AMARELO  = colors.HexColor("#ca8a04")
COR_VERMELHO = colors.HexColor("#dc2626")
COR_CINZA    = colors.HexColor("#6b7280")
COR_FUNDO    = colors.HexColor("#f0fdf4")


def _cor_semaforo(status: str):
    return {"verde": COR_VERDE, "amarelo": COR_AMARELO, "vermelho": COR_VERMELHO}.get(status, COR_CINZA)


@router.get("/imoveis/{imovel_id}/relatorio")
def gerar_relatorio(
    imovel_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Gera e faz o stream do relatório PDF em tempo real.
    """
    imovel = db.query(Imovel).filter(
        Imovel.id == imovel_id,
        Imovel.usuario_id == current_user.id,
    ).first()
    
    if not imovel:
        # HACK: Importação inline. Idealmente, HTTPException deve vir no topo do arquivo.
        # Mantido assim no MVP para agilidade, mas deve ser refatorado para manter o padrão PEP-8.
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Imóvel não encontrado")

    areas = db.query(AreaPrad).filter(AreaPrad.imovel_id == imovel_id).all()
    licencas = db.query(Licenca).filter(Licenca.imovel_id == imovel_id).order_by(Licenca.data_emissao.desc()).all()
    alertas = db.query(Alerta).filter(Alerta.imovel_id == imovel_id, Alerta.lido == False).order_by(Alerta.criado_em.desc()).limit(10).all()

    # TODO: Delegação de Tarefas CPU-Bound.
    # A geração de PDF bloqueia o Event Loop do servidor web. Em produção sob alto tráfego,
    # isso gerará gargalos (Timeouts) para outros usuários. Pós-MVP, a requisição deve
    # retornar um "202 Accepted", enfileirar o job (Celery/SQS) e notificar via Webhook/WebSocket
    # quando o PDF for salvo em um storage (S3) para download.
    pdf_bytes = _gerar_pdf(imovel, areas, licencas, alertas, db)

    nome = (imovel.nome or imovel.codigo_car).replace(" ", "_")
    
    # Decisão Arquitetural: O uso de StreamingResponse evita escrever o PDF no disco
    # do servidor (file system), mantendo a aplicação "Stateless" e pronta para Docker.
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="relatorio_{nome}.pdf"'},
    )


def _gerar_pdf(imovel, areas, licencas, alertas, db) -> bytes:
    """
    Constrói a árvore de elementos visuais do PDF via ReportLab.
    A escolha pelo ReportLab (ao invés de HTML-to-PDF via Puppeteer) garante 
    uma imagem Docker muito mais leve e renderização muito mais rápida no MVP.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
    styles = getSampleStyleSheet()

    titulo_style = ParagraphStyle("titulo", parent=styles["Heading1"], textColor=COR_VERDE, fontSize=18, spaceAfter=4)
    sub_style    = ParagraphStyle("sub", parent=styles["Heading2"], textColor=colors.HexColor("#1f2937"), fontSize=13, spaceBefore=14, spaceAfter=6)
    body_style   = ParagraphStyle("body", parent=styles["Normal"], fontSize=10, leading=14, textColor=colors.HexColor("#374151"))
    label_style  = ParagraphStyle("label", parent=styles["Normal"], fontSize=9, textColor=COR_CINZA)

    story = []

    # Cabeçalho
    story.append(Paragraph("HACKAMARH — Sistema de Monitoramento de Áreas Degradadas", label_style))
    story.append(Paragraph(f"Relatório de Propriedade — {date.today().strftime('%d/%m/%Y')}", label_style))
    story.append(HRFlowable(width="100%", thickness=2, color=COR_VERDE, spaceAfter=10))
    story.append(Paragraph(imovel.nome or "Propriedade Rural", titulo_style))

    # Dados do imóvel
    story.append(Paragraph("Dados da Propriedade", sub_style))
    dados_imovel = [
        ["Código CAR", imovel.codigo_car],
        ["Área Total", f"{float(imovel.area_total_ha):,.2f} ha"],
        ["Status", imovel.status_regularizacao.replace("_", " ").title()],
    ]
    t = Table(dados_imovel, colWidths=[5*cm, 12*cm])
    t.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("TEXTCOLOR", (0, 0), (0, -1), COR_CINZA),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, COR_FUNDO]),
    ]))
    story.append(t)

    # Áreas PRAD
    if areas:
        story.append(Paragraph("Áreas PRAD Monitoradas", sub_style))
        cabecalho = [["Nome", "Tipo", "Área (ha)", "NDVI Atual", "Semáforo"]]
        linhas = []
        for a in areas:
            ndvi_str = f"{float(a.ndvi_atual):.4f}" if a.ndvi_atual else "—"
            linhas.append([a.nome, a.tipo_area.upper(), f"{float(a.area_ha):.2f}", ndvi_str, a.status_semaforo.title()])

        t2 = Table(cabecalho + linhas, colWidths=[5*cm, 3*cm, 3*cm, 3*cm, 3*cm])
        style_prad = [
            ("BACKGROUND", (0, 0), (-1, 0), COR_VERDE),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COR_FUNDO]),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
        ]
        for i, a in enumerate(areas, 1):
            cor = _cor_semaforo(a.status_semaforo)
            style_prad.append(("TEXTCOLOR", (4, i), (4, i), cor))
            style_prad.append(("FONTNAME", (4, i), (4, i), "Helvetica-Bold"))
        t2.setStyle(TableStyle(style_prad))
        story.append(t2)

        # Histórico NDVI por área
        # FIXME: Padrão N+1 Queries e Quebra de Separação de Conceitos (SRP).
        # Fazer queries de banco de dados (db.query) de forma iterativa dentro da função 
        # que desenha o PDF degrada a performance (1 query para cada área PRAD = N+1).
        # O ideal é carregar os dados em memória antecipadamente no controller usando 
        # `joinedload` e passar apenas dicionários ou objetos puros para o `_gerar_pdf`.
        for a in areas:
            historico = db.query(NdviHistorico).filter(
                NdviHistorico.area_prad_id == a.id
            ).order_by(NdviHistorico.data_referencia.desc()).limit(6).all()
            
            if historico:
                story.append(Spacer(1, 8))
                story.append(Paragraph(f"NDVI — {a.nome} (últimos meses)", label_style))
                h_cab = [["Mês/Ano", "NDVI Médio", "Mín", "Máx", "Nuvem %"]]
                h_lin = [[
                    r.data_referencia.strftime("%m/%Y"),
                    f"{float(r.ndvi_medio):.4f}",
                    f"{float(r.ndvi_min):.4f}" if r.ndvi_min else "—",
                    f"{float(r.ndvi_max):.4f}" if r.ndvi_max else "—",
                    f"{float(r.cobertura_nuvem):.1f}%" if r.cobertura_nuvem else "—",
                ] for r in historico]
                th = Table(h_cab + h_lin, colWidths=[3*cm, 4*cm, 3*cm, 3*cm, 4*cm])
                th.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#d1fae5")),
                    ("FONTSIZE", (0, 0), (-1, -1), 9),
                    ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#e5e7eb")),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                ]))
                story.append(th)

    # Alertas ativos
    if alertas:
        story.append(Paragraph("Alertas Ativos", sub_style))
        for al in alertas:
            cor_al = {"critica": COR_VERMELHO, "alta": colors.HexColor("#ea580c"), "media": COR_AMARELO}.get(al.severidade, COR_CINZA)
            story.append(Paragraph(f"<font color='#{cor_al.hexval()[2:]}'>■</font> <b>{al.titulo}</b>", body_style))
            if al.descricao:
                story.append(Paragraph(al.descricao, label_style))
            story.append(Spacer(1, 4))

    # Licenças
    if licencas:
        story.append(Paragraph("Licenças e Pendências", sub_style))
        l_cab = [["Tipo", "Nº Documento", "Data Emissão", "Status", "Fonte"]]
        l_lin = [[
            l.tipo.upper(),
            l.numero_documento or "—",
            l.data_emissao.strftime("%d/%m/%Y"),
            l.status.title(),
            l.fonte,
        ] for l in licencas]
        tl = Table(l_cab + l_lin, colWidths=[2.5*cm, 4*cm, 3*cm, 3*cm, 4.5*cm])
        tl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#fef3c7")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#e5e7eb")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COR_FUNDO]),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(tl)

    # Rodapé
    story.append(Spacer(1, 20))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#e5e7eb")))
    story.append(Paragraph(
        f"Gerado em {date.today().strftime('%d/%m/%Y')} — HACKAMARH / FAPTGULHAS 1ª Edição — Eixo 2: Restauração Ecológica",
        label_style,
    ))

    doc.build(story)
    return buf.getvalue()