"""DATASUS TabNet: óbitos infantis (SIM) e nascidos vivos (SINASC) por município de residência.

O TabNet só responde por http e devolve uma tabela em texto (formato "prn", separado por ";").
A taxa de mortalidade infantil é óbitos de menores de 1 ano por mil nascidos vivos. Para cidade
pequena um ano só oscila muito (2 óbitos em 100 nascimentos viram 20 por mil), por isso o ETL
publica também a taxa dos últimos 3 anos somados.
"""

from __future__ import annotations

import html
import logging
import re
import urllib.parse
import urllib.request

log = logging.getLogger("observa_etl")

TABNET = "http://tabnet.datasus.gov.br/cgi"
USER_AGENT = "observa-brasil-etl/1.0 (+https://github.com/Enrikenobi/observa-brasil-data)"
FONTES = {
    # def, prefixo do arquivo por ano, incremento (por residência)
    "obitos_infantis": ("sim/cnv/inf10br.def", "infbr", "Óbitos_p/Residênc"),
    "nascidos_vivos": ("sinasc/cnv/nvbr.def", "nvbr", "Nascim_p/resid.mãe"),
}


def _abrir(url: str, data: bytes | None = None, timeout: int = 300) -> str:
    req = urllib.request.Request(url, data=data, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("latin-1")


def filtros(form_html: str) -> list[str]:
    """Nomes dos filtros (selects que começam com S) do formulário."""
    return re.findall(r'<select[^>]*name="(S[^"]+)"', form_html, re.I)


def anos_disponiveis(form_html: str, prefixo: str) -> list[int]:
    return sorted({2000 + int(a) for a in re.findall(rf'value="{prefixo}(\d\d)\.dbf"', form_html, re.I)})


def corpo(nomes_filtros: list[str], incremento: str, arquivo: str) -> bytes:
    campos = [("Linha", "Município"), ("Coluna", "--Não-Ativa--"), ("Incremento", incremento), ("Arquivos", arquivo)]
    campos += [(n, "TODAS_AS_CATEGORIAS__") for n in nomes_filtros]
    campos += [("formato", "prn"), ("mostre", "Mostra")]
    return urllib.parse.urlencode(campos, encoding="latin-1").encode("ascii")


def ler_prn(resposta: str) -> dict[str, int]:
    """Tabela "prn" -> {código IBGE de 6 dígitos: valor}."""
    m = re.search(r"<PRE>(.*?)</PRE>", resposta, re.S | re.I)
    texto = html.unescape(m.group(1) if m else resposta)
    out: dict[str, int] = {}
    for linha in texto.splitlines():
        partes = [p.strip().strip('"') for p in linha.split(";")]
        if len(partes) < 2:
            continue
        cod = re.match(r"(\d{6})\s", partes[0])
        valor = partes[-1].replace(".", "")
        if cod and valor.isdigit():
            out[cod.group(1)] = int(valor)
    return out


def buscar(serie: str, ano: int) -> dict[str, int]:
    definicao, prefixo, incremento = FONTES[serie]
    form = _abrir(f"{TABNET}/deftohtm.exe?{definicao}")
    arquivo = f"{prefixo}{ano % 100:02d}.dbf"
    resp = _abrir(f"{TABNET}/tabcgi.exe?{definicao}", corpo(filtros(form), incremento, arquivo))
    dados = ler_prn(resp)
    log.info("TabNet %s %s: %d municípios", serie, ano, len(dados))
    return dados
