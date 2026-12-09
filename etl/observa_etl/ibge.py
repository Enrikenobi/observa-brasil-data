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


# Brasília presta contas ao SICONFI como estado (DF), não como município.
FORA_DO_ESCOPO = {"5300108"}


def list_municipios(ufs: list[str] | None = None) -> list[dict]:
    """Todos os municípios do IBGE (5.570), opcionalmente só das UFs pedidas."""
    items = [parse_localidade(item) for item in fetch_json(f"{BASE}/v1/localidades/municipios")]
    wanted = {uf.upper() for uf in ufs} if ufs else None
    return sorted(
        (m for m in items if m["codigo"] not in FORA_DO_ESCOPO and (wanted is None or m["uf"] in wanted)),
        key=lambda m: m["codigo"],
    )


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


def parse_series(payload: list[dict]) -> dict[str, dict[int, float]]:
    out: dict[str, dict[int, float]] = {}
    for variavel in payload:
        for resultado in variavel["resultados"]:
            for serie in resultado["series"]:
                points = out.setdefault(serie["localidade"]["id"], {})
                for ano, valor in serie["serie"].items():
                    if valor not in (None, "", "-", "...", "X"):
                        points[int(ano)] = float(valor)
    return out


def closest_year(points: dict[int, float], ano: int) -> tuple[int, float] | None:
    if not points:
        return None
    best = min(points, key=lambda year: (abs(year - ano), year))
    return best, points[best]


def fetch_populacao_ano(codes: list[str], ano: int) -> dict[str, tuple[int, float]]:
    """População do ano pedido (denominador do PIB per capita).

    O IBGE não publica estimativa em todo ano (ex.: ano do Censo); usa então o
    Censo 2022 (tabela 4709) e, se ainda faltar, a estimativa de ano mais próximo.
    """
    series: dict[str, dict[int, float]] = {}
    for start in range(0, len(codes), 50):
        chunk = _localidades(codes[start : start + 50])
        for tabela, variavel in ((6579, 9324), (4709, 93)):
            url = f"{BASE}/v3/agregados/{tabela}/periodos/-10/variaveis/{variavel}?localidades={chunk}"
            for code, points in parse_series(fetch_json(url)).items():
                merged = series.setdefault(code, {})
                for year, value in points.items():
                    merged.setdefault(year, value)
    return {code: found for code in codes if (found := closest_year(series.get(code, {}), ano))}


def fetch_pib(codes: list[str]) -> dict[str, tuple[int, float]]:
    """PIB a preços correntes (mil R$), último ano publicado."""
    return _agregado(5938, 37, codes)


# --------------------------------------------------------------------------- todos os municípios

def _todos(tabela: int, variavel: int, periodos: str) -> list[dict]:
    """Agregado para todos os municípios do país numa única chamada (N6[all])."""
    return fetch_json(f"{BASE}/v3/agregados/{tabela}/periodos/{periodos}/variaveis/{variavel}?localidades=N6%5Ball%5D", timeout=300)


def fetch_populacao_todos() -> dict[str, tuple[int, float]]:
    return parse_agregado(_todos(6579, 9324, "-1"))


def fetch_pib_todos() -> dict[str, tuple[int, float]]:
    return parse_agregado(_todos(5938, 37, "-1"))


def fetch_populacao_series_todos() -> dict[str, dict[int, float]]:
    """Estimativas (6579) e Censo 2022 (4709) dos últimos anos, para o denominador do PIB per capita."""
    series: dict[str, dict[int, float]] = {}
    for tabela, variavel in ((6579, 9324), (4709, 93)):
        for code, points in parse_series(_todos(tabela, variavel, "-10")).items():
            merged = series.setdefault(code, {})
            for year, value in points.items():
                merged.setdefault(year, value)
    return series


def list_estados() -> list[dict]:
    """As 27 UFs: código IBGE de 2 dígitos, sigla, nome e região."""
    return sorted(
        (
            {"codigo": str(e["id"]), "uf": e["sigla"], "nome": e["nome"], "regiao": e["regiao"]["nome"]}
            for e in fetch_json(f"{BASE}/v1/localidades/estados")
        ),
        key=lambda e: e["uf"],
    )
