"""
Upload e listagem de evidências de campo (fotos geolocalizadas).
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
    area = _get_area_or_404(db, area_id, current_user.id)

    ext = Path(foto.filename or "foto.jpg").suffix.lower()
    if ext not in EXTENSOES_PERMITIDAS:
        raise HTTPException(status_code=422, detail="Formato de imagem não suportado. Use JPG, PNG ou WEBP.")

    conteudo = await foto.read()
    if len(conteudo) > TAMANHO_MAXIMO:
        raise HTTPException(status_code=413, detail="Foto muito grande. Máximo 15 MB.")

    # Extrai EXIF
    exif = extrair_exif(conteudo)
    lat_final = latitude or exif.get("latitude")
    lon_final = longitude or exif.get("longitude")
    data_foto = exif.get("data_foto") or datetime.now(timezone.utc)

    if lat_final is None or lon_final is None:
        raise HTTPException(
            status_code=422,
            detail="Coordenadas GPS não encontradas na foto. Informe latitude e longitude manualmente.",
        )

    # Salva arquivo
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
    _get_area_or_404(db, area_id, current_user.id)
    return (
        db.query(EvidenciaCampo)
        .filter(EvidenciaCampo.area_prad_id == area_id)
        .order_by(EvidenciaCampo.data_foto.desc())
        .all()
    )


def _get_area_or_404(db: Session, area_id: uuid.UUID, usuario_id: uuid.UUID) -> AreaPrad:
    area = (
        db.query(AreaPrad)
        .join(Imovel)
        .filter(AreaPrad.id == area_id, Imovel.usuario_id == usuario_id)
        .first()
    )
    if not area:
        raise HTTPException(status_code=404, detail="Área PRAD não encontrada")
    return area
