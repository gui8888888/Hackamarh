"""
Extração de metadados EXIF de fotos: coordenadas GPS e data/hora.
"""
from datetime import datetime, timezone
from typing import Optional

from PIL import Image, ExifTags


def extrair_exif(caminho_ou_bytes) -> dict:
    """
    Extrai latitude, longitude e data da foto a partir dos dados EXIF.
    Retorna dict com as chaves encontradas; valores podem ser None se ausentes.
    """
    resultado = {"latitude": None, "longitude": None, "data_foto": None}
    try:
        if isinstance(caminho_ou_bytes, (bytes, bytearray)):
            import io
            img = Image.open(io.BytesIO(caminho_ou_bytes))
        else:
            img = Image.open(caminho_ou_bytes)

        exif_raw = img._getexif()
        if not exif_raw:
            return resultado

        exif = {ExifTags.TAGS.get(k, k): v for k, v in exif_raw.items()}

        # GPS
        gps_info = exif.get("GPSInfo")
        if gps_info:
            gps = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_info.items()}
            lat = _dms_to_decimal(gps.get("GPSLatitude"), gps.get("GPSLatitudeRef"))
            lon = _dms_to_decimal(gps.get("GPSLongitude"), gps.get("GPSLongitudeRef"))
            if lat is not None and lon is not None:
                resultado["latitude"] = lat
                resultado["longitude"] = lon

        # Data/hora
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
    """Converte graus/minutos/segundos para decimal."""
    if not dms or len(dms) < 3:
        return None
    try:
        graus = float(dms[0])
        minutos = float(dms[1])
        segundos = float(dms[2])
        decimal = graus + minutos / 60 + segundos / 3600
        if ref in ("S", "W"):
            decimal = -decimal
        return round(decimal, 7)
    except (TypeError, ZeroDivisionError):
        return None
