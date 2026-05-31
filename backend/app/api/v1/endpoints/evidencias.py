"""
Gestão de Evidências de Campo (Provas Fotográficas).

Este módulo é vital para a trilha de auditoria do sistema. Ele permite que o 
produtor rural envie fotos geolocalizadas comprovando o avanço do PRAD 
(Plano de Recuperação de Áreas Degradadas). As fotos passam por extração de 
metadados (EXIF) para garantir a veracidade da localização e data.
"""
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.area_prad import AreaPrad
from app.models.evidencia import EvidenciaCampo
from app.models.imovel import Imovel
from app.models.usuario import Usuario
from app.schemas.evidencia import EvidenciaResponse
from app.utils.exif import extrair_exif

router = APIRouter(tags=["evidencias"])

# Decisão de Negócio: Restrição a formatos de imagem compactados para economizar 
# storage e banda, além de excluir nativamente formatos executáveis (segurança).
EXTENSOES_PERMITIDAS = {".jpg", ".jpeg", ".png", ".webp"}
TAMANHO_MAXIMO = 15 * 1024 * 1024  # 15 MB


@router.post(
    "/prad/{area_id}/evidencias",
    response_model=EvidenciaResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_evidencia(
    area_id: uuid.UUID,
    foto: UploadFile = File(...),
    observacao: str = Form(default=""),
    latitude: float = Form(default=None),
    longitude: float = Form(default=None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Processa o upload de uma nova evidência fotográfica.
    Prioriza a extração de coordenadas nativas da foto (EXIF) como medida de antifraude,
    utilizando as coordenadas manuais apenas como fallback (ex: fotos enviadas via WhatsApp perdem o EXIF).
    """
    area = _get_area_or_404(db, area_id, current_user.id)

    ext = Path(foto.filename or "foto.jpg").suffix.lower()
    if ext not in EXTENSOES_PERMITIDAS:
        raise HTTPException(status_code=422, detail="Formato de imagem não suportado. Use JPG, PNG ou WEBP.")

    # FIXME: Gargalo de Memória.
    # O método `await foto.read()` carrega o arquivo inteiro (até 15MB) na memória RAM da aplicação.
    # Aceitável para o MVP, mas em produção sob alto tráfego causará exaustão de memória (OOM Kills).
    # O ideal é usar streaming de dados (ex: `shutil.copyfileobj(foto.file, destination)`).
    conteudo = await foto.read()
    if len(conteudo) > TAMANHO_MAXIMO:
        raise HTTPException(status_code=413, detail="Foto muito grande. Máximo 15 MB.")

    exif = extrair_exif(conteudo)
    lat_final = latitude or exif.get("latitude")
    lon_final = longitude or exif.get("longitude")
    data_foto = exif.get("data_foto") or datetime.now(timezone.utc)

    if lat_final is None or lon_final is None:
        raise HTTPException(
            status_code=422,
            detail="Coordenadas GPS não encontradas na foto. Informe latitude e longitude manualmente.",
        )

    # TODO: Escalabilidade Horizontal (Cloud Storage).
    # Salvar em disco local (File System) quebra a natureza stateless dos contêineres Docker. 
    # Se o app escalar para múltiplas réplicas, a foto salva no contêiner A não será lida pelo contêiner B.
    # Para o pós-MVP, substituir esta escrita local por upload direto (ou via pre-signed URL) para AWS S3 / GCP Cloud Storage.
    upload_dir = Path(settings.UPLOAD_DIR) / "evidencias" / str(area_id)
    upload_dir.mkdir(parents=True, exist_ok=True)

    nome_arquivo = f"{uuid.uuid4()}{ext}"
    caminho = upload_dir / nome_arquivo
    caminho.write_bytes(conteudo)

    foto_url = f"/uploads/evidencias/{area_id}/{nome_arquivo}"

    evidencia = EvidenciaCampo(
        area_prad_id=area_id,
        usuario_id=current_user.id,
        foto_url=foto_url,
        latitude=round(lat_final, 7),
        longitude=round(lon_final, 7),
        data_foto=data_foto,
        observacao=observacao.strip() or None,
    )
    db.add(evidencia)
    db.commit()
    db.refresh(evidencia)
    return evidencia


@router.get("/prad/{area_id}/evidencias", response_model=list[EvidenciaResponse])
def listar_evidencias(
    area_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Lista a linha do tempo de evidências fotográficas submetidas para uma área específica.
    """
    _get_area_or_404(db, area_id, current_user.id)
    return (
        db.query(EvidenciaCampo)
        .filter(EvidenciaCampo.area_prad_id == area_id)
        .order_by(EvidenciaCampo.data_foto.desc())
        .all()
    )


def _get_area_or_404(db: Session, area_id: uuid.UUID, usuario_id: uuid.UUID) -> AreaPrad:
    """
    Função utilitária para buscar o PRAD e validar o isolamento de locatário (Tenant Isolation).
    
    O JOIN com a tabela Imovel é mandatório para garantir que o usuário autenticado 
    seja realmente o proprietário da área, prevenindo acesso ou upload não autorizado por terceiros.
    """
    area = (
        db.query(AreaPrad)
        .join(Imovel)
        .filter(AreaPrad.id == area_id, Imovel.usuario_id == usuario_id)
        .first()
    )
    if not area:
        raise HTTPException(status_code=404, detail="Área PRAD não encontrada")
    return area