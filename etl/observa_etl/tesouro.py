"""Tesouro Transparente: transferências constitucionais mensais para municípios (FPM)."""

from __future__ import annotations

import csv
import io
import logging
import re

from .http import fetch_bytes, fetch_json
from .text import normalize_name

PACKAGE_URL = (
    "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show"
    "?id=af4e7c47-2132-4d9a-bd7c-34e28a210b03"
)
RESOURCE_RE = re.compile(r"Transferencia_Mensal_Municipios_(\d{6})", re.IGNORECASE)


def list_monthly_resources(limit: int) -> list[tuple[str, str]]:
    """[(AAAAMM, url)] dos arquivos mensais mais recentes, do mais antigo ao mais novo."""
    package = fetch_json(PACKAGE_URL, use_cache=False)
    found: dict[str, str] = {}
    for resource in package["result"]["resources"]:
        match = RESOURCE_RE.search(resource.get("name", ""))
        if match and resource.get("format", "").upper() == "CSV":
            found[match.group(1)] = resource["url"]
    return sorted(found.items())[-limit:]


def nome_chave(nome: str) -> str:
    """Chave para casar o nome do CSV com o do IBGE: "D'OESTE", "D OESTE" e "DOESTE" viram o mesmo."""
    return normalize_name(nome).replace(" ", "")


def _num(value: str) -> float:
    value = (value or "").strip()
    if not value:
        return 0.0
    if "," in value:  # formato brasileiro, se aparecer
        value = value.replace(".", "").replace(",", ".")
    return float(value)


def parse_fpm_csv(raw: bytes, wanted: dict[tuple[str, str], str]) -> dict[tuple[int, int], dict[str, dict[str, float]]]:
    """CSV mensal -> {(ano, mes): {codigo_ibge: {"bruto": x, "liquido": y}}}.

    O arquivo identifica o município por nome + UF (sem código IBGE). "FPM" e
    "FPM 1%" são os valores creditados; a retenção para o FUNDEB sobre o FPM
    aparece como Item "FPM" com Transferência "FUNDEB"/"AJUSTE FUNDEB".
    """
    text = raw.decode("latin-1")
    reader = csv.reader(io.StringIO(text), delimiter=";")
    header = next(reader)
    out: dict[tuple[int, int], dict[str, dict[str, float]]] = {}
    for row in reader:
        if len(row) < 9:
            continue
        nome, uf, ano, mes, d1, d2, d3, item, transferencia = (c.strip() for c in row[:9])
        codigo = wanted.get((nome_chave(nome), uf.upper()))
        if not codigo or not item.upper().startswith("FPM"):
            continue
        valor = _num(d1) + _num(d2) + _num(d3)
        bucket = out.setdefault((int(ano), int(mes)), {}).setdefault(codigo, {"bruto": 0.0, "liquido": 0.0})
        tipo = transferencia.upper()
        if tipo.startswith("FPM"):
            bucket["liquido"] += valor
            bucket["bruto"] += valor
        elif "FUNDEB" in tipo:
            bucket["bruto"] += valor
    del header
    return out


def fetch_fpm_mensal(municipios: list[dict], months: int = 12) -> dict[tuple[int, int], dict[str, dict[str, float]]]:
    wanted = {(nome_chave(m["nome"]), m["uf"]): m["id"] for m in municipios}
    merged: dict[tuple[int, int], dict[str, dict[str, float]]] = {}
    # Alguns meses saem com nome fora do padrão; busca folga e corta em `months`.
    for _, url in list_monthly_resources(months + 3):
        merged.update(parse_fpm_csv(fetch_bytes(url), wanted))
    result = dict(sorted(merged.items())[-months:])
    found = {codigo for por_mun in result.values() for codigo in por_mun}
    missing = [nome for (nome, uf), codigo in wanted.items() if codigo not in found]
    if missing:
        logging.getLogger("observa_etl").warning("FPM sem correspondência no CSV: %s", ", ".join(missing))
    return result
