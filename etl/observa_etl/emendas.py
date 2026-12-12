"""Quem mandou emendas para cada cidade: pagamentos por favorecido do Portal da Transparência.

Fonte: download "Emendas parlamentares" do Portal da Transparência (CGU), arquivo
EmendasParlamentares_PorFavorecido.csv. Cada linha é um pagamento de uma emenda a um
favorecido num mês, com o autor (deputado, senador, bancada estadual, comissão ou relator).

Critério: só entram pagamentos à administração municipal (o próprio município, fundos
municipais como o de saúde, órgãos, autarquias e fundações municipais). Pagamentos a
empresas, ONGs e governos estaduais na mesma cidade ficam de fora. O ano é o do pagamento.

Saída (public/data/v2/emendas):
- resumo.json: totais e ranking de autores por ano.
- municipios/{ibge}.json: quem mandou dinheiro para a cidade, por ano.
- autores/{codigo}.json: para quais cidades cada autor mandou, por ano.

Uso: python -m observa_etl.emendas --data-dir ../public/data/v2 --out-dir ../public/data/v2/emendas
"""

from __future__ import annotations

import argparse
import csv
import difflib
import io
import json
import logging
import re
import shutil
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Iterator

from .http import fetch_bytes
from .text import normalize_name, slugify

log = logging.getLogger("observa_etl")

URL = "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/UNICO"
ARQUIVO = "EmendasParlamentares_PorFavorecido.csv"
ANO_INICIAL = 2015

# Grafias do Portal que não casam com o nome atual do IBGE.
APELIDOS = {
    ("SP", "embu"): "embu das artes",
    ("RN", "acu"): "assu",
    ("RN", "presidente juscelino"): "serra caiada",
    ("RN", "augusto severo"): "campo grande",
    ("TO", "fortaleza do tabocao"): "tabocao",
    ("RR", "sao luiz"): "sao luiz do anaua",
    ("PB", "serido"): "sao vicente do serido",
    ("CE", "itapage"): "itapaje",
    ("PE", "iguaraci"): "iguaracy",
    ("MT", "poxoreo"): "poxoreu",
    ("RN", "ares"): "arez",
    ("SP", "florinia"): "florinea",
    ("MA", "governador edison lobao"): "ribeiraozinho do maranhao",
}

ESTADOS = {
    "acre": "Acre", "alagoas": "Alagoas", "amapa": "Amapá", "amazonas": "Amazonas", "bahia": "Bahia",
    "ceara": "Ceará", "distrito federal": "Distrito Federal", "espirito santo": "Espírito Santo",
    "goias": "Goiás", "maranhao": "Maranhão", "mato grosso": "Mato Grosso",
    "mato grosso do sul": "Mato Grosso do Sul", "minas gerais": "Minas Gerais", "para": "Pará",
    "paraiba": "Paraíba", "parana": "Paraná", "pernambuco": "Pernambuco", "piaui": "Piauí",
    "rio de janeiro": "Rio de Janeiro", "rio grande do norte": "Rio Grande do Norte",
    "rio grande do sul": "Rio Grande do Sul", "rondonia": "Rondônia", "roraima": "Roraima",
    "santa catarina": "Santa Catarina", "sao paulo": "São Paulo", "sergipe": "Sergipe",
    "tocantins": "Tocantins",
}
MINUSCULAS = {"de", "da", "do", "das", "dos", "e", "a", "o", "em", "na", "no"}


# --------------------------------------------------------------------------- utilidades

def numero_br(value: str | None) -> float:
    """"1.000.000,00" -> 1000000.0; vazio -> 0."""
    if not value:
        return 0.0
    try:
        return float(value.replace(".", "").replace(",", ".")) if "," in value else float(value)
    except ValueError:
        return 0.0


def nome_bonito(value: str) -> str:
    """"BANCADA DE RONDONIA" -> "Bancada de Rondônia"; "PR. MARCO FELICIANO" -> "Pr. Marco Feliciano"."""
    value = re.sub(r"\s+", " ", value.strip())
    m = re.match(r"(?i)bancada (?:de|da|do|dos|das) (.+)$", value)
    if m and normalize_name(m.group(1)) in ESTADOS:
        return f"Bancada {value.split()[1].lower()} {ESTADOS[normalize_name(m.group(1))]}"
    m = re.match(r"(?i)com\.\s*(.+)$", value)
    if m:
        resto = nome_bonito(m.group(1))
        primeira, _, demais = resto.partition(" ")
        if primeira.lower() in {"de", "da", "do", "das", "dos"}:
            return f"Comissão {primeira.lower()} {demais}"
        return f"Comissão de {resto}"
    palavras = value.lower().split(" ")
    return " ".join(
        p if i and p in MINUSCULAS else p[:1].upper() + p[1:] for i, p in enumerate(palavras)
    )


def tipo_autor(tipo_emenda: str, nome: str) -> str:
    """parlamentar | bancada | comissao | relator | sem_autor."""
    t = tipo_emenda.lower()
    if "relator" in t or nome.upper().startswith("RELATOR"):
        return "relator"
    if "bancada" in t:
        return "bancada"
    if "comiss" in t:
        return "comissao"
    if not nome or nome.lower().startswith("sem informa"):
        return "sem_autor"
    return "parlamentar"


def e_municipal(natureza: str) -> bool:
    """Administração municipal: o município, fundos, órgãos, autarquias e fundações municipais."""
    n = natureza.strip().lower()
    return n == "município" or n == "municipio" or "municipal" in n


def e_pix(tipo_emenda: str) -> bool:
    """Transferência especial, a "emenda Pix": o dinheiro cai direto no caixa da prefeitura."""
    return "especia" in tipo_emenda.lower()


def chave_autor(codigo: str, nome: str) -> str:
    codigo = (codigo or "").strip()
    if codigo and codigo.upper() not in {"S/I", "SEM INFORMAÇÃO", "-1"} and re.fullmatch(r"[\w-]+", codigo):
        return codigo
    return slugify(nome) or "sem-autor"


class MapaMunicipios:
    """(UF, nome do Portal) -> código IBGE, com apelidos e aproximação dentro da UF."""

    def __init__(self, municipios: Iterable[tuple[str, str, str]]):
        self.por_uf: dict[str, dict[str, str]] = defaultdict(dict)
        for codigo, nome, uf in municipios:
            self.por_uf[uf][normalize_name(nome)] = codigo
        self.cache: dict[tuple[str, str], str | None] = {}

    def codigo(self, uf: str, nome: str) -> str | None:
        uf = uf.strip().upper()
        chave = (uf, normalize_name(nome))
        if chave in self.cache:
            return self.cache[chave]
        nomes = self.por_uf.get(uf, {})
        alvo = APELIDOS.get(chave, chave[1])
        codigo = nomes.get(alvo)
        if codigo is None and nomes:
            parecido = difflib.get_close_matches(alvo, nomes.keys(), n=1, cutoff=0.88)
            codigo = nomes[parecido[0]] if parecido else None
        self.cache[chave] = codigo
        return codigo


# --------------------------------------------------------------------------- leitura

def linhas_do_zip(conteudo: bytes, arquivo: str = ARQUIVO) -> Iterator[dict]:
    with zipfile.ZipFile(io.BytesIO(conteudo)) as zf:
        nome = next(n for n in zf.namelist() if n.lower() == arquivo.lower())
        with zf.open(nome) as handle:
            yield from csv.DictReader(io.TextIOWrapper(handle, encoding="latin-1"), delimiter=";")


def agregar(linhas: Iterable[dict], mapa: MapaMunicipios, *, ano_inicial: int = ANO_INICIAL) -> dict:
    """Soma pagamentos à administração municipal por (ano, município, autor).

    Devolve {"valores": {(ano, ibge, autor): [valor, pix]}, "autores": {autor: (nome, tipo)},
    "sem_municipio": {(uf, nome): valor}, "fora": valor pago a outros favorecidos}.
    """
    valores: dict[tuple[int, str, str], list[float]] = defaultdict(lambda: [0.0, 0.0])
    autores: dict[str, tuple[str, str]] = {}
    sem_municipio: dict[tuple[str, str], float] = defaultdict(float)
    fora = 0.0
    for row in linhas:
        try:
            ano = int((row.get("Ano/Mês") or "")[:4])
        except ValueError:
            continue
        if ano < ano_inicial:
            continue
        valor = numero_br(row.get("Valor Recebido"))
        if not valor:
            continue
        if not e_municipal(row.get("Natureza Jurídica") or ""):
            fora += valor
            continue
        uf, cidade = row.get("UF Favorecido") or "", row.get("Município Favorecido") or ""
        ibge = mapa.codigo(uf, cidade)
        if ibge is None:
            sem_municipio[(uf, cidade)] += valor
            continue
        tipo_emenda = row.get("Tipo de Emenda") or ""
        nome = (row.get("Nome do Autor da Emenda") or "").strip()
        tipo = tipo_autor(tipo_emenda, nome)
        if tipo == "relator":
            autor, nome = "relator-geral", "Relator-geral do Orçamento"
        elif tipo == "sem_autor":
            autor, nome = "sem-autor", "Autor não informado"
        else:
            autor, nome = chave_autor(row.get("Código do Autor da Emenda") or "", nome), nome_bonito(nome)
        autores.setdefault(autor, (nome, tipo))
        bucket = valores[(ano, ibge, autor)]
        bucket[0] += valor
        if e_pix(tipo_emenda):
            bucket[1] += valor
    return {"valores": dict(valores), "autores": autores, "sem_municipio": dict(sem_municipio), "fora": fora}


# --------------------------------------------------------------------------- saída

def r(v: float) -> int:
    """Reais inteiros: os centavos não mudam nenhuma leitura e pesam nos arquivos."""
    return round(v)


def montar(agregado: dict, *, hoje: str | None = None) -> tuple[dict, dict[str, dict], dict[str, dict]]:
    valores, autores = agregado["valores"], agregado["autores"]
    por_municipio: dict[str, dict[int, dict[str, list[float]]]] = defaultdict(lambda: defaultdict(dict))
    por_autor: dict[str, dict[int, dict[str, list[float]]]] = defaultdict(lambda: defaultdict(dict))
    for (ano, ibge, autor), (valor, pix) in valores.items():
        if abs(valor) < 0.005:
            continue
        por_municipio[ibge][ano][autor] = [valor, pix]
        por_autor[autor][ano][ibge] = [valor, pix]

    anos = sorted({ano for (ano, _, _) in valores})
    totais: dict[str, dict] = {}
    ranking: dict[str, dict[str, list]] = {}
    for ano in anos + ["todos"]:
        filtro = (lambda a: True) if ano == "todos" else (lambda a, ano=ano: a == ano)
        soma = defaultdict(float)
        cidades_total: set[str] = set()
        linhas: dict[str, list] = defaultdict(list)
        for autor, por_ano in por_autor.items():
            nome, tipo = autores[autor]
            total = pix = 0.0
            cidades: set[str] = set()
            for a, destinos in por_ano.items():
                if not filtro(a):
                    continue
                for ibge, (v, p) in destinos.items():
                    total += v
                    pix += p
                    if v > 0:
                        cidades.add(ibge)
            if abs(total) < 0.005:
                continue
            soma["total"] += total
            soma["pix"] += pix
            soma[tipo] += total
            cidades_total |= cidades
            if tipo in ("parlamentar", "bancada", "comissao"):
                linhas[tipo].append([autor, nome, r(total), r(pix), len(cidades)])
        chave = str(ano)
        totais[chave] = {k: r(v) for k, v in soma.items()} | {"municipios": len(cidades_total)}
        ranking[chave] = {tipo: sorted(itens, key=lambda x: -x[2]) for tipo, itens in linhas.items()}

    hoje = hoje or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    resumo = {
        "versao": 1,
        "atualizado": hoje,
        "fonte": "Portal da Transparência (CGU), emendas parlamentares por favorecido",
        "fonteUrl": "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares",
        "criterio": "Pagamentos à administração municipal (prefeitura e fundos municipais), pelo ano do pagamento.",
        "anos": anos,
        "colunas": ["codigo", "nome", "valor", "pix", "cidades"],
        "totais": totais,
        "ranking": ranking,
    }

    municipios: dict[str, dict] = {}
    for ibge, por_ano in por_municipio.items():
        saida = []
        for ano in sorted(por_ano, reverse=True):
            itens = sorted(por_ano[ano].items(), key=lambda kv: -kv[1][0])
            linhas = [[autor, autores[autor][0], autores[autor][1], r(v), r(p)] for autor, (v, p) in itens]
            saida.append({
                "ano": ano,
                "total": r(sum(v for _, (v, _) in itens)),
                "pix": r(sum(p for _, (_, p) in itens)),
                "autores": linhas,
            })
        municipios[ibge] = {"versao": 1, "codigoIbge": ibge, "colunas": ["codigo", "nome", "tipo", "valor", "pix"], "anos": saida}

    por_autor_saida: dict[str, dict] = {}
    for autor, por_ano in por_autor.items():
        nome, tipo = autores[autor]
        saida = []
        for ano in sorted(por_ano, reverse=True):
            itens = sorted(por_ano[ano].items(), key=lambda kv: -kv[1][0])
            saida.append({
                "ano": ano,
                "total": r(sum(v for _, (v, _) in itens)),
                "pix": r(sum(p for _, (_, p) in itens)),
                "municipios": [[ibge, r(v), r(p)] for ibge, (v, p) in itens],
            })
        por_autor_saida[autor] = {"versao": 1, "codigo": autor, "nome": nome, "tipo": tipo, "colunas": ["codigoIbge", "valor", "pix"], "anos": saida}
    return resumo, municipios, por_autor_saida


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def carregar_municipios(data_dir: Path) -> list[tuple[str, str, str]]:
    indice = json.loads((data_dir / "indice.json").read_text(encoding="utf-8"))
    colunas = indice["colunas"]["municipio"]
    i_nome, i_uf = colunas.index("nome"), colunas.index("uf")
    lista = [(m[0], m[i_nome], m[i_uf]) for m in indice["municipios"]]
    lista += [(m[0], m[1], m[2]) for m in indice.get("semDados", [])]
    return lista


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, required=True, help="public/data/v2 (lê indice.json)")
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--zip", type=Path, help="ZIP já baixado (padrão: baixa do Portal)")
    parser.add_argument("--minimo", type=int, default=4000, help="Falha se menos municípios que isso")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(message)s")

    conteudo = args.zip.read_bytes() if args.zip else fetch_bytes(URL, use_cache=False, timeout=600)
    mapa = MapaMunicipios(carregar_municipios(args.data_dir))
    agregado = agregar(linhas_do_zip(conteudo), mapa)
    sem = sorted(agregado["sem_municipio"].items(), key=lambda kv: -kv[1])
    log.info("Sem município casado: %d nomes, R$ %.1f mi: %s", len(sem), sum(v for _, v in sem) / 1e6, sem[:15])
    log.info("Pago a outros favorecidos (fora do critério): R$ %.1f bi", agregado["fora"] / 1e9)

    resumo, municipios, autores = montar(agregado)
    if len(municipios) < args.minimo:
        raise SystemExit(f"Só {len(municipios)} municípios com emendas; esperado ao menos {args.minimo}.")
    for ano in resumo["anos"]:
        t = resumo["totais"][str(ano)]
        log.info("%s: R$ %.2f bi para %d municípios (parlamentar %.2f, bancada %.2f, comissão %.2f, relator %.2f, Pix %.2f)",
                 ano, t.get("total", 0) / 1e9, t["municipios"], t.get("parlamentar", 0) / 1e9, t.get("bancada", 0) / 1e9,
                 t.get("comissao", 0) / 1e9, t.get("relator", 0) / 1e9, t.get("pix", 0) / 1e9)
    ultimo = str(resumo["anos"][-2] if len(resumo["anos"]) > 1 else resumo["anos"][-1])
    log.info("Top 10 parlamentares %s: %s", ultimo, [(x[1], round(x[2] / 1e6, 1)) for x in resumo["ranking"][ultimo].get("parlamentar", [])[:10]])

    if args.out_dir.exists():
        shutil.rmtree(args.out_dir)
    write_json(args.out_dir / "resumo.json", resumo)
    for ibge, dados in municipios.items():
        write_json(args.out_dir / "municipios" / f"{ibge}.json", dados)
    for autor, dados in autores.items():
        write_json(args.out_dir / "autores" / f"{autor}.json", dados)
    log.info("Gravados %d municípios e %d autores em %s", len(municipios), len(autores), args.out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
