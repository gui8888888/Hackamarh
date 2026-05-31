"""
Integração com MapBiomas Alerta via GraphQL.
Busca alertas de desmatamento vinculados ao polígono do imóvel.
"""
from datetime import date
from typing import Optional

import httpx

GRAPHQL_URL = "https://plataforma.alerta.mapbiomas.org/api/v2/graphql"

QUERY_ALERTAS = """
query AlertasPorEstado($estado: String!, $limit: Int!) {
  alerts(state: $estado, limit: $limit) {
    alertCode
    detectedAt
    publishedAt
    areaHa
    source
    status
    territory {
      name
    }
  }
}
"""


def buscar_alertas_desmatamento(
    estado: str = "TO",
    limite: int = 20,
) -> list[dict]:
    """
    Busca alertas de desmatamento recentes do MapBiomas Alerta para o Tocantins.
    Retorna lista normalizada.
    """
    try:
        with httpx.Client(timeout=20) as client:
            resp = client.post(
                GRAPHQL_URL,
                json={
                    "query": QUERY_ALERTAS,
                    "variables": {"estado": estado, "limit": limite},
                },
                headers={"Content-Type": "application/json"},
            )
            if resp.status_code != 200:
                return []

            data = resp.json()
            alerts = data.get("data", {}).get("alerts", []) or []
            return [_normalizar_alerta(a) for a in alerts if a]
    except Exception:
        return []


def _normalizar_alerta(a: dict) -> dict:
    return {
        "tipo": "desmat",
        "numero_documento": a.get("alertCode") or "",
        "data_emissao": _parse_data(a.get("detectedAt") or a.get("publishedAt")),
        "data_validade": None,
        "status": "ativo" if a.get("status") in ("ACTIVE", None) else "cancelado",
        "fonte": "mapbiomas_alerta",
        "descricao": (
            f"Alerta de desmatamento MapBiomas: {a.get('areaHa', 0):.2f} ha — "
            f"{a.get('source', 'PRODES')} — {a.get('territory', {}).get('name', '')}"
        ),
    }


def _parse_data(valor) -> date:
    if not valor:
        return date.today()
    try:
        from datetime import datetime
        return datetime.fromisoformat(str(valor)[:10]).date()
    except Exception:
        return date.today()
