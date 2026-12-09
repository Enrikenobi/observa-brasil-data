"""IBGE: localidades, população estimada (tabela 6579) e PIB municipal (tabela 5938)."""

from __future__ import annotations

from .http import fetch_json
from .text import normalize_name

BASE = "https://servicodados.ibge.gov.br/api"


def resolve_municipios(pairs: list[tuple[str, str]]) -> list[dict]:
    """Converte (nome, UF) em registros com código IBGE de 7 dígitos e região."""
    by_uf: dict[str, list[dict]] = {}
    resolved = []
    for nome, uf in pairs:
        if uf not in by_uf:
            by_uf[uf] = fetch_json(f"{BASE}/v1/localidades/estados/{uf}/municipios")
        wanted = normalize_name(nome)
        match = next((m for m in by_uf[uf] if normalize_name(m["nome"]) == wanted), None)
        if not match:
            raise ValueError(f"Município não encontrado no IBGE: {nome}/{uf}")
        resolved.append(parse_localidade(match))
    return resolved


def parse_localidade(item: dict) -> dict:
    uf = item["microrregiao"]["mesorregiao"]["UF"] if item.get("microrregiao") else item["regiao-imediata"]["regiao-intermediaria"]["UF"]
    return {
        "codigo": str(item["id"]),
        "nome": item["nome"],
        "uf": uf["sigla"],
        "regiao": uf["regiao"]["nome"],
    }


def _localidades(codes: list[str]) -> str:
    return "N6%5B" + ",".join(codes) + "%5D"


def parse_agregado(payload: list[dict]) -> dict[str, tuple[int, float]]:
    """Resposta da API de agregados -> {codigo: (ano, valor)} com o período mais recente."""
    out: dict[str, tuple[int, float]] = {}
    for variavel in payload:
        for resultado in variavel["resultados"]:
            for serie in resultado["series"]:
                code = serie["localidade"]["id"]
                points = [
                    (int(ano), float(valor))
                    for ano, valor in serie["serie"].items()
                    if valor not in (None, "", "-", "...", "X")
                ]
                if points:
                    out[code] = max(points)
    return out


def _agregado(tabela: int, variavel: int, codes: list[str], periodos: str = "-1") -> dict[str, tuple[int, float]]:
    out: dict[str, tuple[int, float]] = {}
    for start in range(0, len(codes), 50):
        chunk = codes[start : start + 50]
        url = f"{BASE}/v3/agregados/{tabela}/periodos/{periodos}/variaveis/{variavel}?localidades={_localidades(chunk)}"
        out.update(parse_agregado(fetch_json(url)))
    return out


def fetch_populacao(codes: list[str]) -> dict[str, tuple[int, float]]:
    """População residente estimada (pessoas), último ano publicado."""
    return _agregado(6579, 9324, codes)


def fetch_pib(codes: list[str]) -> dict[str, tuple[int, float]]:
    """PIB a preços correntes (mil R$), último ano publicado."""
    return _agregado(5938, 37, codes)
