"""
Integração com dados abertos do IBAMA via CKAN.
Fontes: embargos, autos de infração e ASV/SINAFLOR.
"""
from datetime import date, datetime
from typing import Optional

import httpx

CKAN_BASE = "https://dadosabertos.ibama.gov.br/api/3/action"

# IDs dos recursos CKAN (embargos e autos de infração com coordenadas)
RESOURCE_EMBARGOS = "embargos-ibama"
RESOURCE_AUTOS    = "auto-de-infracao"


def _get_resource_id(client: httpx.Client, dataset_name: str) -> Optional[str]:
    """Busca o resource_id mais recente de um dataset CKAN."""
    try:
        resp = client.get(
            f"{CKAN_BASE}/package_show",
            params={"id": dataset_name},
            timeout=15,
        )
        if resp.status_code != 200:
            return None
        resources = resp.json().get("result", {}).get("resources", [])
        for r in resources:
            if r.get("format", "").upper() in ("CSV", "JSON"):
                return r.get("id")
    except Exception:
        pass
    return None


def buscar_embargos_por_car(codigo_car: str) -> list[dict]:
    """
    Busca embargos do IBAMA vinculados ao código CAR.
    Retorna lista de registros normalizados.
    """
    try:
        with httpx.Client(timeout=20) as client:
            resource_id = _get_resource_id(client, "embargos-de-area")
            if not resource_id:
                return _embargos_fallback(codigo_car)

            resp = client.get(
                f"{CKAN_BASE}/datastore_search",
                params={
                    "resource_id": resource_id,
                    "q": codigo_car,
                    "limit": 20,
                },
            )
            if resp.status_code != 200:
                return _embargos_fallback(codigo_car)

            records = resp.json().get("result", {}).get("records", [])
            return [_normalizar_embargo(r) for r in records if r]
    except Exception:
        return _embargos_fallback(codigo_car)


def buscar_autos_por_car(codigo_car: str) -> list[dict]:
    """Busca autos de infração do IBAMA vinculados ao código CAR."""
    try:
        with httpx.Client(timeout=20) as client:
            resource_id = _get_resource_id(client, "auto-de-infracao")
            if not resource_id:
                return []

            resp = client.get(
                f"{CKAN_BASE}/datastore_search",
                params={
                    "resource_id": resource_id,
                    "q": codigo_car,
                    "limit": 20,
                },
            )
            if resp.status_code != 200:
                return []

            records = resp.json().get("result", {}).get("records", [])
            return [_normalizar_auto(r) for r in records if r]
    except Exception:
        return []


def _normalizar_embargo(r: dict) -> dict:
    return {
        "tipo": "embargo",
        "numero_documento": r.get("num_embargo") or r.get("numero") or "",
        "data_emissao": _parse_data(r.get("dat_embargo") or r.get("data_embargo")),
        "data_validade": None,
        "status": "ativo",
        "fonte": "ibama_ckan",
        "descricao": r.get("des_infracao") or r.get("descricao") or "Embargo IBAMA",
    }


def _normalizar_auto(r: dict) -> dict:
    return {
        "tipo": "auto",
        "numero_documento": r.get("num_auto") or r.get("numero") or "",
        "data_emissao": _parse_data(r.get("dat_auto") or r.get("data")),
        "data_validade": None,
        "status": "ativo",
        "fonte": "ibama_ckan",
        "descricao": r.get("des_infracao") or r.get("descricao") or "Auto de infração IBAMA",
    }


def _parse_data(valor) -> date:
    if not valor:
        return date.today()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(str(valor)[:10], fmt[:8]).date()
        except ValueError:
            continue
    return date.today()


def _embargos_fallback(codigo_car: str) -> list[dict]:
    """Retorna lista vazia quando CKAN não responde — sem dados fictícios."""
    return []
