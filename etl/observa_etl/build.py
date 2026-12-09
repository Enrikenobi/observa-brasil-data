"""ETL em três etapas para os 5.570 municípios.

1. ``base``: IBGE (cadastro, população, PIB) e Tesouro (FPM mensal), poucas chamadas
   que já trazem todos os municípios.
2. ``uf``: SICONFI (DCA e extrato de entregas) dos municípios de uma UF. No GitHub
   Actions roda um job por UF em paralelo. Exercícios fechados são lidos dos arquivos
   já publicados (``municipios/{ibge}.json``) e só o exercício corrente é rebuscado.
3. ``publicar``: junta base + partes e grava ``indice.json``, um arquivo por município
   e o ``sitemap.xml``. O formato está em ``src/lib/api/contracts-v2.ts``.
"""

from __future__ import annotations

import json
import logging
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path

from . import ibge, siconfi, tesouro
from .text import slugify

log = logging.getLogger("observa_etl")

MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
TRANSFERENCIAS = ["FPM", "Fundeb", "SUS", "Convênios", "Royalties", "ICMS"]
ORIGENS = ["FPM", "ICMS", "IPTU", "ISS", "Fundeb", "SUS", "Convênios", "Royalties", "Outras"]
FUNCOES = ["Administração", "Assistência Social", "Saúde", "Educação", "Cultura", "Infraestrutura", "Transporte", "Outras"]
COLUNAS_MUNICIPIO = [
    "codigoIbge", "nome", "uf", "regiao", "populacao", "populacaoAno", "receita", "despesa",
    "receitaPerCapita", "porte", "status", "transparencia", "exercicio", "receitaPropria",
    "transferencias", "pib", "pibPerCapita", "populacaoPibAno", "pibAno",
]
SITE_URL = "https://observa-brasil-data.vercel.app"

# Campos do contrato que ainda não têm fonte oficial integrada. O aviso da interface lê esta lista.
CAMPOS_SIMULADOS = [
    "IDHM",
    "IDEB",
    "Mortalidade infantil",
    "Cobertura vacinal",
    "Eficiência",
    "Score municipal",
    "Contratos",
]

# A partir de 2022 o ementário de receitas dos municípios usa os códigos de
# ORIGEM_CONTAS; antes disso o FPM aparecia em outra conta e sairia zerado.
PRIMEIRO_ANO_EMENTARIO = 2022


def mi(valor: float) -> float:
    """Reais -> R$ milhões, com 2 casas."""
    return round(valor / 1_000_000, 2)


def porte(populacao: int) -> str:
    if populacao > 2_000_000:
        return "Metrópole"
    if populacao > 500_000:
        return "Grande"
    if populacao > 100_000:
        return "Médio"
    return "Pequeno"


def status(receita: float, despesa: float) -> str:
    ratio = despesa / receita if receita else 0
    return "Crítico" if ratio > 1.05 else "Atenção" if ratio > 0.95 else "Saudável"


def anos_dca(ano_base: int, anos_historico: int = 4) -> list[int]:
    return list(range(max(ano_base - anos_historico + 1, PRIMEIRO_ANO_EMENTARIO), ano_base + 1))


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


# --------------------------------------------------------------------------- etapa 1: base

def build_base(*, ano_base: int, ufs: list[str] | None = None, limite: int = 0, meses_fpm: int = 12) -> dict:
    municipios = ibge.list_municipios(ufs)
    if limite:
        municipios = municipios[:limite]
    log.info("IBGE: %d municípios", len(municipios))
    populacao = ibge.fetch_populacao_todos()
    pib = ibge.fetch_pib_todos()
    pop_series = ibge.fetch_populacao_series_todos()

    for m in municipios:
        codigo = m["codigo"]
        if codigo in populacao:
            m["populacao"] = list(populacao[codigo])
        if codigo in pib:
            m["pib"] = list(pib[codigo])
            ref = ibge.closest_year(pop_series.get(codigo, {}), pib[codigo][0])
            if ref:
                m["populacaoPib"] = list(ref)

    log.info("Tesouro: FPM mensal")
    try:
        fpm_mensal = tesouro.fetch_fpm_mensal([{"id": m["codigo"], **m} for m in municipios], meses_fpm)
    except RuntimeError as error:
        log.warning("Transferências do Tesouro indisponíveis: %s", error)
        fpm_mensal = {}
    fpm_serie = [
        {
            "mes": f"{MESES[mes - 1]}/{str(ano)[2:]}",
            "fpm": mi(sum(v["bruto"] for v in por_mun.values())),
            "fpmAjustado": mi(sum(v["liquido"] for v in por_mun.values())),
        }
        for (ano, mes), por_mun in fpm_mensal.items()
    ]
    return {
        "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "anoBase": ano_base,
        "anos": anos_dca(ano_base),
        "municipios": municipios,
        "fpmSerie": fpm_serie,
    }


# --------------------------------------------------------------------------- etapa 2: SICONFI por UF

def fetch_dca_ano(codigo: str, ano: int) -> dict | None:
    receitas = siconfi.summarize_receitas(siconfi.fetch_dca(codigo, ano, siconfi.ANEXO_RECEITAS))
    despesas = siconfi.summarize_despesas(siconfi.fetch_dca(codigo, ano, siconfi.ANEXO_DESPESAS_FUNCAO))
    if not (receitas and despesas):
        return None
    return {"receitas": arredondar(receitas), "despesas": arredondar(despesas)}


def arredondar(value):
    if isinstance(value, float):
        return round(value, 2)
    if isinstance(value, dict):
        return {k: arredondar(v) for k, v in value.items()}
    return value


def load_cached_dca(data_dir: Path | None, codigo: str) -> dict[int, dict]:
    """DCA já publicada no arquivo do município (exercícios fechados quase não mudam)."""
    if not data_dir:
        return {}
    path = data_dir / "municipios" / f"{codigo}.json"
    if not path.exists():
        return {}
    try:
        return {int(ano): dados for ano, dados in read_json(path).get("dca", {}).items()}
    except (ValueError, json.JSONDecodeError):
        return {}


def collect_municipio(codigo: str, anos: list[int], ano_base: int, cache: dict[int, dict]) -> dict:
    dca: dict[int, dict] = {}
    buscados = 0
    falhas = 0
    for ano in anos:
        if ano < ano_base and ano in cache:
            dca[ano] = cache[ano]
            continue
        try:
            dados = fetch_dca_ano(codigo, ano)
            buscados += 1
        except RuntimeError as error:
            log.warning("DCA %s/%s indisponível: %s", codigo, ano, error)
            dados = cache.get(ano)
            falhas += 1
        if dados:
            dca[ano] = dados
    transparencia = None
    if dca:
        exercicio = max(dca)
        try:
            transparencia = siconfi.pontualidade_score(siconfi.fetch_extrato(codigo, exercicio), exercicio)
        except RuntimeError as error:
            log.warning("Extrato SICONFI %s indisponível: %s", codigo, error)
            falhas += 1
    return {
        "dca": {str(a): d for a, d in sorted(dca.items())},
        "transparencia": transparencia,
        "buscados": buscados,
        "falhas": falhas,
    }


def build_uf(base: dict, uf: str, *, data_dir: Path | None, workers: int = 3) -> dict:
    anos, ano_base = base["anos"], base["anoBase"]
    municipios = [m for m in base["municipios"] if m["uf"] == uf]
    log.info("SICONFI %s: %d municípios, exercícios %s", uf, len(municipios), anos)
    started = time.monotonic()

    def run(m: dict) -> tuple[str, dict]:
        return m["codigo"], collect_municipio(m["codigo"], anos, ano_base, load_cached_dca(data_dir, m["codigo"]))

    out: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for i, (codigo, dados) in enumerate(pool.map(run, municipios), start=1):
            out[codigo] = dados
            if i % 50 == 0 or i == len(municipios):
                log.info("%s: %d/%d municípios (%.0fs)", uf, i, len(municipios), time.monotonic() - started)
    # Segunda volta, um pedido por vez, para quem falhou (em geral 429 da API).
    com_falha = [m for m in municipios if out[m["codigo"]]["falhas"]]
    if com_falha:
        log.info("%s: nova tentativa para %d municípios com falha", uf, len(com_falha))
        time.sleep(30)
        for m in com_falha:
            anterior = out[m["codigo"]]
            cache = {**load_cached_dca(data_dir, m["codigo"]), **{int(a): d for a, d in anterior["dca"].items()}}
            # Exercícios já obtidos na 1ª volta entram como cache (inclusive o corrente).
            novo = collect_municipio(m["codigo"], anos, ano_base + 1, cache)
            if anterior["transparencia"] is not None and novo["transparencia"] is None:
                novo["transparencia"] = anterior["transparencia"]
            novo["buscados"] += anterior["buscados"]
            out[m["codigo"]] = novo
    buscados = sum(d.pop("buscados") for d in out.values())
    falhas = sum(1 for d in out.values() if d.pop("falhas"))
    log.info(
        "%s: %d DCAs baixadas, %d municípios sem DCA, %d ainda com falha",
        uf, buscados, sum(1 for d in out.values() if not d["dca"]), falhas,
    )
    return {"uf": uf, "municipios": out}


# --------------------------------------------------------------------------- etapa 3: publicar

def consolidar_serie_anual(series: list[dict], total_municipios: int, cobertura_minima: float = 0.8) -> list[dict]:
    """Soma receita e despesa por ano (a DCA é anual) num painel fixo de municípios.

    Entram os anos em que ao menos `cobertura_minima` dos municípios têm DCA, e só os
    municípios presentes em todos esses anos, para a comparação entre anos ser justa.
    """
    por_ano: dict[int, set[str]] = {}
    for row in series:
        por_ano.setdefault(row["exercicio"], set()).add(row["municipioId"])
    anos = sorted(a for a, ids in por_ano.items() if total_municipios and len(ids) / total_municipios >= cobertura_minima)
    if not anos:
        return []
    painel = set.intersection(*(por_ano[a] for a in anos))
    if not painel:
        return []
    campos = ("receita", "despesa", "fpm", "receitaPropria")
    soma = {a: dict.fromkeys(campos, 0.0) for a in anos}
    for row in series:
        if row["exercicio"] in soma and row["municipioId"] in painel:
            for campo in campos:
                soma[row["exercicio"]][campo] += row.get(campo, 0.0)
    return [{"exercicio": a, **{k: round(v, 2) for k, v in valores.items()}} for a, valores in soma.items()]


def municipio_resumo(base: dict, dca: dict[int, dict], transparencia: float | None) -> dict:
    exercicio = max(dca)
    atual = dca[exercicio]
    receita_total = atual["receitas"]["total"]
    despesa_total = atual["despesas"]["total"]
    pop_ano, pop = base.get("populacao") or (None, 0)
    pop = int(pop)
    resumo = {
        "codigoIbge": base["codigo"],
        "nome": base["nome"],
        "uf": base["uf"],
        "regiao": base["regiao"],
        "populacao": pop,
        "populacaoAno": pop_ano,
        "receita": mi(receita_total),
        "despesa": mi(despesa_total),
        "receitaPerCapita": round(receita_total / pop) if pop else 0,
        "porte": porte(pop),
        "status": status(receita_total, despesa_total),
        "transparencia": transparencia,
        "exercicio": exercicio,
        "receitaPropria": mi(max(atual["receitas"]["receitaPropria"], 0)),
        "transferencias": mi(sum(max(atual["receitas"]["origens"].get(k, 0), 0) for k in TRANSFERENCIAS)),
        "pib": None,
        "pibPerCapita": None,
        "populacaoPibAno": None,
        "pibAno": None,
    }
    if base.get("pib"):
        pib_ano, pib_mil = base["pib"]
        resumo["pib"] = round(pib_mil / 1000, 2)  # mil R$ -> R$ milhões
        pop_ref = (base.get("populacaoPib") or (None, 0))[1]
        resumo["pibPerCapita"] = round(pib_mil * 1000 / pop_ref) if pop_ref else None
        resumo["populacaoPibAno"] = int(pop_ref) if pop_ref else None
        resumo["pibAno"] = pib_ano
    return resumo


def indicadores_municipio(resumo: dict, atual: dict) -> list[dict]:
    codigo, exercicio, pop = resumo["codigoIbge"], resumo["exercicio"], resumo["populacao"]
    receita = atual["receitas"]
    total = receita["total"]
    dependencia = sum(receita["origens"].get(k, 0) for k in TRANSFERENCIAS) / total if total else 0
    funcoes = atual["despesas"]["funcoes"]
    out = [
        {"municipioId": codigo, "exercicio": exercicio, "categoria": "Fiscal", "nome": "Dependência de transferências", "valor": round(dependencia * 100, 1), "unidade": "%", "fonteId": "siconfi"},
        {"municipioId": codigo, "exercicio": exercicio, "categoria": "Fiscal", "nome": "Receita própria", "valor": round(receita["receitaPropria"] / total * 100, 1) if total else 0, "unidade": "%", "fonteId": "siconfi"},
        {"municipioId": codigo, "exercicio": exercicio, "categoria": "Saúde", "nome": "Despesa com saúde per capita", "valor": round(funcoes.get("Saúde", 0) / pop, 2) if pop else 0, "unidade": "R$", "fonteId": "siconfi"},
        {"municipioId": codigo, "exercicio": exercicio, "categoria": "Educação", "nome": "Despesa com educação per capita", "valor": round(funcoes.get("Educação", 0) / pop, 2) if pop else 0, "unidade": "R$", "fonteId": "siconfi"},
    ]
    if resumo["transparencia"] is not None:
        out.append({"municipioId": codigo, "exercicio": exercicio, "categoria": "Transparência", "nome": "Pontualidade das entregas ao SICONFI", "valor": resumo["transparencia"], "unidade": "score", "fonteId": "siconfi"})
    if resumo["pibPerCapita"]:
        out.append({"municipioId": codigo, "exercicio": resumo["pibAno"], "categoria": "Economia", "nome": "PIB per capita", "valor": resumo["pibPerCapita"], "unidade": "R$", "fonteId": "ibge"})
    return out


def build_publicacao(base: dict, partes: list[dict], *, anterior: Path | None = None) -> tuple[dict, dict[str, dict], str]:
    """-> (indice, {codigo: detalhe}, sitemap).

    Município de uma UF cujo job falhou continua com a DCA da publicação `anterior`.
    """
    hoje = date.today().isoformat()
    siconfi_por_codigo = {codigo: dados for parte in partes for codigo, dados in parte["municipios"].items()}
    ufs_processadas = {parte["uf"] for parte in partes}
    reaproveitados = 0

    linhas, sem_dados, detalhes, series = [], [], {}, []
    receitas_total = dict.fromkeys(ORIGENS, 0.0)
    despesas_total = dict.fromkeys(FUNCOES, 0.0)
    exercicios: dict[int, int] = {}

    for m in base["municipios"]:
        codigo = m["codigo"]
        dados = siconfi_por_codigo.get(codigo) or {}
        if m["uf"] not in ufs_processadas:
            cache = load_cached_dca(anterior, codigo)
            if cache:
                dados = {"dca": {str(a): d for a, d in cache.items()}, "transparencia": None}
                reaproveitados += 1
        dca = {int(a): d for a, d in (dados.get("dca") or {}).items()}
        pop = int((m.get("populacao") or (None, 0))[1])
        if not dca:
            sem_dados.append([codigo, m["nome"], m["uf"], pop])
            continue
        resumo = municipio_resumo(m, dca, dados.get("transparencia"))
        exercicio = resumo["exercicio"]
        exercicios[exercicio] = exercicios.get(exercicio, 0) + 1
        atual = dca[exercicio]
        origens = [mi(max(atual["receitas"]["origens"].get(o, 0), 0)) for o in ORIGENS]
        funcoes = [mi(max(atual["despesas"]["funcoes"].get(f, 0), 0)) for f in FUNCOES]
        for o, v in zip(ORIGENS, origens):
            receitas_total[o] += v
        for f, v in zip(FUNCOES, funcoes):
            despesas_total[f] += v
        linhas.append([resumo[k] for k in COLUNAS_MUNICIPIO] + origens + funcoes)

        serie = [
            {
                "exercicio": ano,
                "receita": mi(d["receitas"]["total"]),
                "despesa": mi(d["despesas"]["total"]),
                "fpm": mi(max(d["receitas"]["origens"].get("FPM", 0), 0)),
                "receitaPropria": mi(max(d["receitas"]["receitaPropria"], 0)),
            }
            for ano, d in sorted(dca.items())
        ]
        series.extend({"municipioId": codigo, **row} for row in serie)
        detalhes[codigo] = {
            "versao": 2,
            "codigoIbge": codigo,
            "nome": m["nome"],
            "uf": m["uf"],
            "atualizadoEm": hoje,
            "serieHistorica": serie,
            "indicadores": indicadores_municipio(resumo, atual),
            # Valores em reais por exercício. Também servem de cache para o próximo ETL.
            "dca": {str(a): d for a, d in sorted(dca.items())},
        }

    if reaproveitados:
        log.warning("%d municípios de UFs sem job concluído usam a publicação anterior", reaproveitados)
    if not linhas:
        raise RuntimeError("Nenhum município com dados do SICONFI; nada publicado.")

    serie_nacional = consolidar_serie_anual(series, len(linhas))
    exercicio_ref = max(exercicios, key=lambda a: (exercicios[a], a))
    resumos = [dict(zip(COLUNAS_MUNICIPIO, linha)) for linha in linhas]
    pop_total = sum(r["populacao"] for r in resumos)
    receita_total_all = sum(r["receita"] for r in resumos)
    com_pib = [r for r in resumos if r["pib"] and r["populacaoPibAno"]]
    pib_pc = sum(r["pib"] for r in com_pib) * 1_000_000 / max(1, sum(r["populacaoPibAno"] for r in com_pib))
    transf_total = sum(receitas_total[o] for o in TRANSFERENCIAS)
    pontualidades = [r["transparencia"] for r in resumos if r["transparencia"] is not None]
    pib_ano_ref = max((r["pibAno"] for r in com_pib), default=None)

    def brl(v: float) -> str:
        return "R$ " + f"{v:,.0f}".replace(",", ".")

    def pct(parte: float, total: float) -> str:
        return f"{parte / max(total, 1) * 100:.1f}%".replace(".", ",")

    indicadores_socio = [
        {"nome": "População coberta", "valor": f"{pop_total / 1_000_000:.1f} mi".replace(".", ","), "delta": f"{len(linhas)} municípios", "descricao": "Estimativa de população residente do IBGE"},
        {"nome": "PIB per capita", "valor": brl(pib_pc), "delta": f"ano {pib_ano_ref}", "descricao": "PIB municipal a preços correntes dividido pela população (IBGE)"},
        {"nome": "Receita per capita", "valor": brl(receita_total_all * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Receita orçamentária líquida declarada na DCA (SICONFI)"},
        {"nome": "Dependência de transferências", "valor": pct(transf_total, receita_total_all), "delta": f"exercício {exercicio_ref}", "descricao": "FPM, ICMS, Fundeb, SUS, convênios e royalties sobre a receita total"},
        {"nome": "Saúde per capita", "valor": brl(despesas_total["Saúde"] * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Despesa empenhada na função Saúde (SICONFI)"},
        {"nome": "Educação per capita", "valor": brl(despesas_total["Educação"] * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Despesa empenhada na função Educação (SICONFI)"},
    ]
    if pontualidades:
        indicadores_socio.append({"nome": "Pontualidade SICONFI", "valor": f"{sum(pontualidades) / len(pontualidades):.0f}/100", "delta": f"exercício {exercicio_ref}", "descricao": "Entregas de RREO, RGF, DCA e MSC dentro do prazo legal"})

    def composicao(totais: dict[str, float]) -> list[dict]:
        total = sum(totais.values()) or 1
        return [{"categoria": k, "valor": round(v / total * 100, 1)} for k, v in sorted(totais.items(), key=lambda item: -item[1])]

    fontes = [
        {"id": "ibge", "nome": "IBGE (Localidades e Agregados)", "orgao": "IBGE", "periodicidade": "Anual", "ultimaAtualizacao": hoje},
        {"id": "siconfi", "nome": "SICONFI (DCA e extrato de entregas)", "orgao": "Secretaria do Tesouro Nacional", "periodicidade": "Anual", "ultimaAtualizacao": hoje},
    ]
    if base["fpmSerie"]:
        fontes.append({"id": "tesouro-transferencias", "nome": "Transferências constitucionais", "orgao": "Tesouro Transparente", "periodicidade": "Mensal", "ultimaAtualizacao": hoje})

    total_ibge = len(base["municipios"])
    cobertura = "Completa" if not sem_dados and base["fpmSerie"] else "Parcial"
    indice = {
        "versao": 2,
        "metadata": {
            "dataAtualizacao": hoje,
            "cobertura": cobertura,
            "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "exercicioFiscal": exercicio_ref,
            "fontes": [f["id"] for f in fontes],
            "camposSimulados": CAMPOS_SIMULADOS,
            "municipiosIbge": total_ibge,
            "municipiosComDados": len(linhas),
            "municipiosPorExercicio": {str(a): n for a, n in sorted(exercicios.items())},
        },
        "colunas": {"municipio": COLUNAS_MUNICIPIO, "receitas": ORIGENS, "despesas": FUNCOES},
        "municipios": linhas,
        "semDados": sem_dados,
        "serieReceitaDespesa": [{"mes": str(r["exercicio"]), "receita": r["receita"], "despesa": r["despesa"]} for r in serie_nacional],
        "serieHistorica": serie_nacional,
        "composicaoDespesas": composicao(despesas_total),
        "composicaoReceitas": composicao(receitas_total),
        "fpmSerie": base["fpmSerie"],
        "indicadoresSocio": indicadores_socio,
        "fontesDados": fontes,
    }
    return indice, detalhes, build_sitemap(resumos, hoje)


def build_sitemap(resumos: list[dict], hoje: str) -> str:
    paginas = ["", "municipios", "mapa", "ranking", "comparador", "receitas", "despesas", "fpm", "indicadores", "alertas", "metodologia"]
    urls = [f"{SITE_URL}/{p}" for p in paginas]
    urls += [f"{SITE_URL}/municipios/{r['codigoIbge']}-{slugify(r['nome'])}" for r in resumos]
    body = "".join(f"<url><loc>{u}</loc><lastmod>{hoje}</lastmod></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n'


def publicar(indice: dict, detalhes: dict[str, dict], sitemap: str, out_dir: Path, sitemap_path: Path | None) -> None:
    municipios_dir = out_dir / "municipios"
    municipios_dir.mkdir(parents=True, exist_ok=True)
    for codigo, detalhe in detalhes.items():
        write_json(municipios_dir / f"{codigo}.json", detalhe)
    # Município que deixou de ter dados não fica com arquivo velho.
    for path in municipios_dir.glob("*.json"):
        if path.stem not in detalhes:
            path.unlink()
    write_json(out_dir / "indice.json", indice)
    if sitemap_path:
        sitemap_path.write_text(sitemap, encoding="utf-8")


# --------------------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="ETL de dados públicos do Observa Brasil.")
    sub = parser.add_subparsers(dest="etapa", required=True)

    p_base = sub.add_parser("base", help="IBGE + FPM de todos os municípios")
    p_base.add_argument("--out", required=True)
    p_base.add_argument("--ano-base", type=int, default=date.today().year - 1, help="Último exercício da DCA a tentar")
    p_base.add_argument("--ufs", default="", help="Só estas UFs, separadas por vírgula (teste)")
    p_base.add_argument("--limite", type=int, default=0, help="Só os N primeiros municípios (teste)")

    p_uf = sub.add_parser("uf", help="SICONFI dos municípios de uma UF")
    p_uf.add_argument("--base", required=True)
    p_uf.add_argument("--uf", required=True)
    p_uf.add_argument("--data-dir", default="", help="Pasta publicada (lê a DCA de exercícios fechados)")
    p_uf.add_argument("--workers", type=int, default=3)
    p_uf.add_argument("--out", required=True)

    p_pub = sub.add_parser("publicar", help="Junta as partes e grava os arquivos do site")
    p_pub.add_argument("--base", required=True)
    p_pub.add_argument("--partes", nargs="+", required=True)
    p_pub.add_argument("--out-dir", required=True)
    p_pub.add_argument("--sitemap", default="")
    p_pub.add_argument("--minimo", type=int, default=1, help="Falha se publicar menos municípios que isso")

    sub.add_parser("ufs", help="Lista as UFs para a matriz do GitHub Actions")

    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    if args.etapa == "ufs":
        ufs = sorted({m["uf"] for m in ibge.list_municipios()})
        print(json.dumps(ufs))
        return 0
    if args.etapa == "base":
        ufs = [u.strip().upper() for u in args.ufs.split(",") if u.strip()] or None
        write_json(Path(args.out), build_base(ano_base=args.ano_base, ufs=ufs, limite=args.limite))
        return 0
    if args.etapa == "uf":
        data_dir = Path(args.data_dir) if args.data_dir else None
        write_json(Path(args.out), build_uf(read_json(Path(args.base)), args.uf.upper(), data_dir=data_dir, workers=args.workers))
        return 0

    partes = [read_json(Path(p)) for p in args.partes]
    indice, detalhes, sitemap = build_publicacao(read_json(Path(args.base)), partes, anterior=Path(args.out_dir))
    publicados = indice["metadata"]["municipiosComDados"]
    if publicados < args.minimo:
        log.error("Só %d municípios com dados (mínimo %d); nada publicado.", publicados, args.minimo)
        return 1
    publicar(indice, detalhes, sitemap, Path(args.out_dir), Path(args.sitemap) if args.sitemap else None)
    log.info("Publicados %d municípios (%d sem DCA) em %s", publicados, len(indice["semDados"]), args.out_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
