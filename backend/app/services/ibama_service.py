"""
Serviço de Integração com o Portal de Dados Abertos do IBAMA (CKAN).

Atua como uma Camada Anticorrupção (Anti-Corruption Layer) para normalizar
dados governamentais. Transforma o vocabulário do SIFISC (Sistema de Fiscalização) 
no domínio interno da nossa aplicação (Licenças e Pendências ESG).
"""
from datetime import date, datetime
from typing import Optional

import httpx

CKAN_BASE = "https://dadosabertos.ibama.gov.br/api/3/action"

# Nomes lógicos (packages) dos recursos CKAN (embargos e autos de infração)
RESOURCE_EMBARGOS = "embargos-ibama"
RESOURCE_AUTOS    = "auto-de-infracao"


def _get_resource_id(client: httpx.Client, dataset_name: str) -> Optional[str]:
    """
    Descobre dinamicamente o UUID do recurso mais recente no portal do governo.
    
    Decisão Arquitetural: O CKAN frequentemente altera os UUIDs internos dos 
    recursos (resources) quando os arquivos são reprocessados pelo órgão. 
    Buscar o ID dinamicamente em vez de "cravá-lo" (hardcode) garante que a 
    integração não quebre silenciosamente a cada atualização mensal do IBAMA.
    """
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
    Consome a API de busca do datastore para localizar infrações específicas de um imóvel.
    """
    try:
        # FIXME: Gargalo de Thread (I/O Síncrono em API Assíncrona).
        # A API FastAPI utiliza Uvicorn (Assíncrono). Instanciar `httpx.Client()` sincronicamente
        # faz com que a thread do worker fique travada esperando a resposta lenta do IBAMA (até 20s),
        # impedindo que outros usuários usem o sistema. Pós-MVP, é mandatório migrar 
        # para `httpx.AsyncClient()`.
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
        # TODO: Refatoração DRY (Don't Repeat Yourself).
        # Este método é quase idêntico ao `buscar_embargos_por_car`. Para evolução do código,
        # ambos devem ser abstraídos em uma função genérica `_buscar_datastore_ckan(dataset_name, query)`.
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
    """Padroniza a resposta caótica da API governamental para o formato interno."""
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
    """Padroniza a resposta caótica da API governamental para o formato interno."""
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
    """
    HACK: Programação Defensiva contra "Data Swamp".
    APIs de dados abertos frequentemente alteram formatos de serialização de data 
    sem aviso (ex: de ISO8601 para DD/MM/YYYY). Este try/except em cascata atua como um 
    filtro de resiliência, garantindo que o sistema não devolva Erro 500 apenas por 
    uma mudança de string no órgão governamental.
    """
    if not valor:
        return date.today()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(str(valor)[:10], fmt[:8]).date()
        except ValueError:
            continue
    return date.today()


def _embargos_fallback(codigo_car: str) -> list[dict]:
    """
    Decisão de Negócio (Fail-Open / Graceful Degradation):
    Retorna uma lista vazia quando o CKAN não responde. Para o escopo de adoção do MVP, 
    preferimos assumir o risco de "falso-negativo" (não exibir um embargo existente) 
    a impedir que o produtor rural cadastre sua propriedade por falhas em serviços de terceiros.
    """
    return []