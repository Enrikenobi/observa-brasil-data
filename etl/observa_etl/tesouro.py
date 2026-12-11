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


# --------------------------------------------------------------------------- CAPAG e emendas

CKAN = "https://www.tesourotransparente.gov.br/ckan/api/3/action"
NOTAS_CAPAG = {"A+", "A", "B+", "B", "C", "D"}
_DATA_RE = re.compile(r"(\d{2})/(\d{2})/(\d{4})")
_ANO_RE = re.compile(r"(20\d{2})")


def _ordem_recurso(nome: str) -> tuple:
    """Chave para achar o arquivo mais novo pelo nome ("2026 - 01/09/2026", "2024 - Revisão")."""
    data = _DATA_RE.search(nome)
    ano = _ANO_RE.search(nome)
    return (
        int(ano.group(1)) if ano else 0,
        (data.group(3), data.group(2), data.group(1)) if data else ("", "", ""),
        "revis" in nome.lower(),
    )


def recurso_mais_novo(pacote: str, formatos: tuple[str, ...]) -> dict:
    package = fetch_json(f"{CKAN}/package_show?id={pacote}", use_cache=False)
    recursos = [r for r in package["result"]["resources"] if (r.get("format") or "").upper() in formatos]
    if not recursos:
        raise RuntimeError(f"Nenhum arquivo {formatos} em {pacote}")
    return max(recursos, key=lambda r: _ordem_recurso(r.get("name") or ""))


def _pct(valor: str) -> float | None:
    """'27,98%' -> 27.98; '0.2798' (fração do XLSX) -> 27.98; vazio ou 'n.d.' -> None."""
    valor = (valor or "").strip()
    if not valor or valor.lower().startswith("n"):
        return None
    try:
        if valor.endswith("%"):
            return round(float(valor[:-1].replace(".", "").replace(",", ".")), 2)
        return round(float(valor.replace(",", ".")) * 100, 2)
    except ValueError:
        return None


def _nota(valor: str) -> str | None:
    valor = (valor or "").strip().upper()
    return valor if valor in NOTAS_CAPAG else None


def parse_capag_municipios(raw: bytes) -> dict[str, dict]:
    from . import xlsx

    for _, rows in xlsx.sheets(raw):
        for i, row in enumerate(rows[:10]):
            if "Código Município Completo" in row and "CAPAG" in row:
                h = {nome.strip(): j for j, nome in enumerate(row)}
                out = {}
                for linha in rows[i + 1:]:
                    def col(nome: str) -> str:
                        j = h.get(nome)
                        return linha[j] if j is not None and j < len(linha) else ""

                    codigo = col("Código Município Completo").strip().split(".")[0]
                    if len(codigo) != 7:
                        continue
                    out[codigo] = {
                        "nota": _nota(col("CAPAG")),
                        "endividamento": _pct(col("Indicador 1")),
                        "poupancaCorrente": _pct(col("Indicador 2")),
                        "liquidez": _pct(col("Indicador 3")),
                        "notas": [_nota(col("Nota 1")), _nota(col("Nota 2")), _nota(col("Nota 3"))],
                    }
                return out
    raise RuntimeError("Planilha da CAPAG sem a coluna 'Código Município Completo'")


def parse_capag_estados(raw: bytes) -> dict[str, dict]:
    text = raw.decode("utf-8-sig", errors="replace") if b"\xc3" in raw[:4000] else raw.decode("latin-1")
    rows = list(csv.reader(io.StringIO(text.lstrip("﻿")), delimiter=";"))
    h = {nome.strip(): j for j, nome in enumerate(rows[0])}
    nota_col = next(j for nome, j in h.items() if nome.startswith("Classificação"))
    out = {}
    for row in rows[1:]:
        if len(row) <= nota_col or len(row[0].strip()) != 2:
            continue

        def col(nome: str) -> str:
            j = h.get(nome)
            return row[j] if j is not None and j < len(row) else ""

        out[row[0].strip().upper()] = {
            "nota": _nota(row[nota_col]),
            "endividamento": _pct(col("Indicador 1")),
            "poupancaCorrente": _pct(col("Indicador 2")),
            "liquidez": _pct(col("Indicador 3")),
            "notas": [_nota(col("Nota 1")), _nota(col("Nota 2")), _nota(col("Nota 3"))],
        }
    return out


def fetch_capag() -> dict:
    """{"municipios": {ibge: capag}, "estados": {UF: capag}, "posicao": {...}} da publicação mais recente."""
    out: dict = {"municipios": {}, "estados": {}, "posicao": {}}
    try:
        rec = recurso_mais_novo("capag-municipios", ("XLSX",))
        out["municipios"] = parse_capag_municipios(fetch_bytes(rec["url"], use_cache=False))
        out["posicao"]["municipios"] = rec["name"]
    except (RuntimeError, KeyError, ValueError) as error:
        logging.getLogger("observa_etl").warning("CAPAG dos municípios indisponível: %s", error)
    try:
        rec = recurso_mais_novo("capag-estados", ("CSV",))
        out["estados"] = parse_capag_estados(fetch_bytes(rec["url"], use_cache=False))
        out["posicao"]["estados"] = rec["name"]
    except (RuntimeError, KeyError, ValueError, StopIteration) as error:
        logging.getLogger("observa_etl").warning("CAPAG dos estados indisponível: %s", error)
    return out


EMENDAS_URL = (
    "https://www.tesourotransparente.gov.br/ckan/dataset/83e419da-1552-46bf-bfc3-05160b2c46c9/"
    "resource/66d69917-a5d8-4500-b4b2-ef1f5d062430/download/emendas-parlamentares.csv"
)


def parse_emendas(raw: bytes, anos: set[int]) -> dict[str, dict[int, dict[str, float]]]:
    """CSV de emendas pagas -> {codigo_ibge: {ano: {total, individual, bancada, especial}}}.

    Município vem com o código IBGE de 7 dígitos; estado, com o de 2 dígitos.
    "especial" = transferência especial (a "emenda Pix"), que vai direto ao caixa do ente.
    """
    text = raw.decode("utf-8-sig") if raw[:3] == b"\xef\xbb\xbf" or b"\xc3" in raw[:100000] else raw.decode("latin-1")
    reader = csv.reader(io.StringIO(text), delimiter=";")
    h = {nome.strip(): j for j, nome in enumerate(next(reader))}
    i_cod, i_ano, i_tipo, i_esp, i_val = (h["Código IBGE"], h["Ano"], h["Nome Emenda"], h["Transferência Especial"], h["Valor"])
    out: dict[str, dict[int, dict[str, float]]] = {}
    for row in reader:
        if len(row) <= i_val:
            continue
        try:
            ano = int(row[i_ano])
        except ValueError:
            continue
        if ano not in anos:
            continue
        codigo = row[i_cod].strip()
        valor = _num(row[i_val])
        bucket = out.setdefault(codigo, {}).setdefault(ano, {"total": 0.0, "individual": 0.0, "bancada": 0.0, "especial": 0.0})
        bucket["total"] += valor
        bucket["bancada" if "Bancada" in row[i_tipo] else "individual"] += valor
        if row[i_esp].strip().lower().startswith("s"):
            bucket["especial"] += valor
    return out


def fetch_emendas(anos: set[int]) -> dict[str, dict[int, dict[str, float]]]:
    return parse_emendas(fetch_bytes(EMENDAS_URL, use_cache=False, timeout=300), anos)
