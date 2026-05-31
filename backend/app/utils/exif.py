"""
Motor de Extração de Metadados de Imagens (EXIF).

Contexto de Negócio: Essencial para a trilha de auditoria e antifraude ambiental.
Garante que as fotos de evidência enviadas pelo produtor rural foram realmente 
tiradas nas coordenadas do PRAD e dentro da vigência do projeto, mitigando o envio 
de fotos falsas, antigas ou baixadas da internet.
"""
from datetime import datetime, timezone
from typing import Optional

from PIL import Image, ExifTags


def extrair_exif(caminho_ou_bytes) -> dict:
    """
    Lê o cabeçalho EXIF de imagens para extrair a geolocalização e o timestamp originais.
    Suporta tanto o caminho no disco quanto bytes em memória para evitar I/O desnecessário
    durante o fluxo assíncrono de upload na API.
    """
    resultado = {"latitude": None, "longitude": None, "data_foto": None}
    
    # TODO: Tratamento de Vulnerabilidades (Decompression Bombs) e Observabilidade.
    # O uso genérico de `except Exception: pass` engole erros críticos. Na biblioteca Pillow,
    # isso mascara ataques de "Decompression Bomb" (arquivos maliciosos projetados para estourar a RAM).
    # Pós-MVP, devemos configurar `Image.MAX_IMAGE_PIXELS` e logar as falhas reais via Sentry.
    try:
        if isinstance(caminho_ou_bytes, (bytes, bytearray)):
            import io
            img = Image.open(io.BytesIO(caminho_ou_bytes))
        else:
            img = Image.open(caminho_ou_bytes)

        # FIXME: Uso de Método Interno Protegido.
        # `_getexif()` é um método interno da biblioteca Pillow (denotado pelo underscore inicial).
        # Ele pode ser modificado ou depreciado sem aviso prévio, quebrando o nosso parser.
        # Para produção, é recomendada a migração para a API pública `img.getexif()` e 
        # iteração formal sobre os IFDs (Image File Directories).
        exif_raw = img._getexif()
        if not exif_raw:
            return resultado

        exif = {ExifTags.TAGS.get(k, k): v for k, v in exif_raw.items()}

        # GPS: Decodificação do bloco GPSInfo
        gps_info = exif.get("GPSInfo")
        if gps_info:
            gps = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_info.items()}
            lat = _dms_to_decimal(gps.get("GPSLatitude"), gps.get("GPSLatitudeRef"))
            lon = _dms_to_decimal(gps.get("GPSLongitude"), gps.get("GPSLongitudeRef"))
            if lat is not None and lon is not None:
                resultado["latitude"] = lat
                resultado["longitude"] = lon

        # Data/hora: Prioriza a data de captura original do sensor da câmera 
        # (DateTimeOriginal) sobre a data de modificação do arquivo (DateTime).
        data_str = exif.get("DateTimeOriginal") or exif.get("DateTime")
        if data_str:
            try:
                resultado["data_foto"] = datetime.strptime(data_str, "%Y:%m:%d %H:%M:%S").replace(tzinfo=timezone.utc)
            except ValueError:
                pass

    except Exception:
        pass

    return resultado


def _dms_to_decimal(dms, ref: Optional[str]) -> Optional[float]:
    """
    Converte o formato nativo do GPS (Graus, Minutos e Segundos) para Graus Decimais.
    
    Decisão Arquitetural: O PostGIS e as bibliotecas de frontend (Leaflet/Mapbox) 
    operam estritamente com Graus Decimais (SRID 4326/WGS84). A conversão imediata 
    aqui padroniza o payload da API e desonera o banco de dados dessa transformação matemática.
    """
    if not dms or len(dms) < 3:
        return None
    try:
        graus = float(dms[0])
        minutos = float(dms[1])
        segundos = float(dms[2])
        
        # Cálculo matemático padrão: Graus + (Minutos / 60) + (Segundos / 3600)
        decimal = graus + minutos / 60 + segundos / 3600
        
        # Ajuste de hemisfério (Sul e Oeste são coordenadas negativas no eixo cartesiano)
        if ref in ("S", "W"):
            decimal = -decimal
            
        return round(decimal, 7)
    except (TypeError, ZeroDivisionError):
        return None