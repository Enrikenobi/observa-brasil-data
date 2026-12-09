"""Monta o snapshot no formato do contrato /snapshot (src/lib/api/contracts.ts)."""

from __future__ import annotations

import json
import logging
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path

from . import ibge, siconfi, tesouro

log = logging.getLogger("observa_etl")

MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
TRANSFERENCIAS = ["FPM", "Fundeb", "SUS", "Convênios", "Royalties", "ICMS"]

# Campos do contrato que ainda não têm fonte oficial integrada e continuam
# simulados no frontend. O aviso da interface lê esta lista.
CAMPOS_SIMULADOS = [
    "IDHM",
    "IDEB",
    "Mortalidade infantil",
    "Cobertura vacinal",
    "Eficiência",
    "Score municipal",
    "Contratos",
]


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


def collect_dca(codigo: str, anos: list[int]) -> dict[int, dict]:
    """{ano: {"receitas": ..., "despesas": ...}} só para anos com as duas partes."""
    out: dict[int, dict] = {}
    for ano in anos:
        try:
            receitas = siconfi.summarize_receitas(siconfi.fetch_dca(codigo, ano, siconfi.ANEXO_RECEITAS))
            despesas = siconfi.summarize_despesas(siconfi.fetch_dca(codigo, ano, siconfi.ANEXO_DESPESAS_FUNCAO))
        except RuntimeError as error:
            log.warning("DCA %s/%s indisponível: %s", codigo, ano, error)
            continue
        if receitas and despesas:
            out[ano] = {"receitas": receitas, "despesas": despesas}
        time.sleep(0.2)
    return out


# A partir de 2022 o ementário de receitas dos municípios usa os códigos de
# ORIGEM_CONTAS; antes disso o FPM aparecia em outra conta e sairia zerado.
PRIMEIRO_ANO_EMENTARIO = 2022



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
    soma = {a: {"receita": 0.0, "despesa": 0.0} for a in anos}
    for row in series:
        if row["exercicio"] in soma and row["municipioId"] in painel:
            soma[row["exercicio"]]["receita"] += row["receita"]
            soma[row["exercicio"]]["despesa"] += row["despesa"]
    return [{"mes": str(a), "receita": round(v["receita"], 2), "despesa": round(v["despesa"], 2)} for a, v in soma.items()]

def build_snapshot(pairs: list[tuple[str, str]], *, ano_base: int, anos_historico: int = 5, meses_fpm: int = 12) -> dict:
    hoje = date.today().isoformat()
    anos = list(range(max(ano_base - anos_historico + 1, PRIMEIRO_ANO_EMENTARIO), ano_base + 1))

    log.info("Resolvendo %d municípios no IBGE", len(pairs))
    municipios_ibge = ibge.resolve_municipios(pairs)
    codes = [m["codigo"] for m in municipios_ibge]
    populacao = ibge.fetch_populacao(codes)
    pib = ibge.fetch_pib(codes)
    # PIB per capita usa a população do mesmo ano do PIB, não a estimativa mais recente.
    pop_pib: dict[str, tuple[int, float]] = {}
    for ano_pib in sorted({ano for ano, _ in pib.values()}):
        codes_ano = [c for c, (ano, _) in pib.items() if ano == ano_pib]
        pop_pib.update(ibge.fetch_populacao_ano(codes_ano, ano_pib))

    municipios, receitas_mun, despesas_mun, series, indicadores = [], [], [], [], []
    exercicios_usados: set[int] = set()

    for base in municipios_ibge:
        codigo = base["codigo"]
        log.info("SICONFI %s %s/%s", codigo, base["nome"], base["uf"])
        dca = collect_dca(codigo, anos)
        if not dca:
            log.warning("Sem DCA para %s/%s; município fora do snapshot", base["nome"], base["uf"])
            continue
        exercicio = max(dca)
        exercicios_usados.add(exercicio)
        atual = dca[exercicio]
        receita_total = atual["receitas"]["total"]
        despesa_total = atual["despesas"]["total"]
        pop_ano, pop = populacao.get(codigo, (None, 0))
        pop = int(pop)
        pib_ano, pib_mil = pib.get(codigo, (None, None))

        try:
            transparencia = siconfi.pontualidade_score(siconfi.fetch_extrato(codigo, exercicio), exercicio)
        except RuntimeError as error:
            log.warning("Extrato SICONFI %s indisponível: %s", codigo, error)
            transparencia = None

        municipio = {
            "id": codigo,
            "codigoIbge": codigo,
            "nome": base["nome"],
            "uf": base["uf"],
            "regiao": base["regiao"],
            "populacao": pop,
            "populacaoAno": pop_ano,
            "idh": None,
            "receita": mi(receita_total),
            "despesa": mi(despesa_total),
            "receitaPerCapita": round(receita_total / pop) if pop else 0,
            "porte": porte(pop),
            "status": status(receita_total, despesa_total),
            "transparencia": transparencia,
            "eficiencia": None,
            "exercicio": exercicio,
            # Valores declarados na DCA, usados direto pelo frontend.
            "receitaPropria": mi(max(atual["receitas"]["receitaPropria"], 0)),
            "transferencias": mi(sum(max(atual["receitas"]["origens"][k], 0) for k in TRANSFERENCIAS)),
        }
        if pib_mil is not None:
            municipio["pib"] = round(pib_mil / 1000, 2)  # mil R$ -> R$ milhões
            pop_ref = pop_pib.get(codigo, (None, 0))[1]
            municipio["pibPerCapita"] = round(pib_mil * 1000 / pop_ref) if pop_ref else 0
            municipio["populacaoPibAno"] = int(pop_ref)
            municipio["pibAno"] = pib_ano
        municipios.append(municipio)

        for origem, valor in atual["receitas"]["origens"].items():
            receitas_mun.append({"municipioId": codigo, "exercicio": exercicio, "origem": origem, "valor": mi(max(valor, 0)), "fonteId": "siconfi"})
        for funcao, valor in atual["despesas"]["funcoes"].items():
            despesas_mun.append({"municipioId": codigo, "exercicio": exercicio, "funcao": funcao, "valor": mi(max(valor, 0)), "fonteId": "siconfi"})
        for ano, dados in sorted(dca.items()):
            series.append({
                "municipioId": codigo,
                "exercicio": ano,
                "receita": mi(dados["receitas"]["total"]),
                "despesa": mi(dados["despesas"]["total"]),
                "fpm": mi(max(dados["receitas"]["origens"]["FPM"], 0)),
                "receitaPropria": mi(max(dados["receitas"]["receitaPropria"], 0)),
            })

        receita = atual["receitas"]
        dependencia = sum(receita["origens"][k] for k in TRANSFERENCIAS) / receita_total if receita_total else 0
        indicadores.extend([
            {"municipioId": codigo, "exercicio": exercicio, "categoria": "Fiscal", "nome": "Dependência de transferências", "valor": round(dependencia * 100, 1), "unidade": "%", "fonteId": "siconfi"},
            {"municipioId": codigo, "exercicio": exercicio, "categoria": "Fiscal", "nome": "Receita própria", "valor": round(receita["receitaPropria"] / receita_total * 100, 1) if receita_total else 0, "unidade": "%", "fonteId": "siconfi"},
            {"municipioId": codigo, "exercicio": exercicio, "categoria": "Saúde", "nome": "Despesa com saúde per capita", "valor": round(atual["despesas"]["funcoes"].get("Saúde", 0) / pop, 2) if pop else 0, "unidade": "R$", "fonteId": "siconfi"},
            {"municipioId": codigo, "exercicio": exercicio, "categoria": "Educação", "nome": "Despesa com educação per capita", "valor": round(atual["despesas"]["funcoes"].get("Educação", 0) / pop, 2) if pop else 0, "unidade": "R$", "fonteId": "siconfi"},
        ])
        if transparencia is not None:
            indicadores.append({"municipioId": codigo, "exercicio": exercicio, "categoria": "Transparência", "nome": "Pontualidade das entregas ao SICONFI", "valor": transparencia, "unidade": "score", "fonteId": "siconfi"})
        if "pibPerCapita" in municipio:
            indicadores.append({"municipioId": codigo, "exercicio": pib_ano, "categoria": "Economia", "nome": "PIB per capita", "valor": municipio["pibPerCapita"], "unidade": "R$", "fonteId": "ibge"})

    if not municipios:
        raise RuntimeError("Nenhum município com dados do SICONFI; snapshot não gerado.")

    log.info("Baixando transferências mensais (FPM) do Tesouro")
    try:
        fpm_mensal = tesouro.fetch_fpm_mensal(municipios, meses_fpm)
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

    serie_receita_despesa = consolidar_serie_anual(series, len(municipios))

    def composicao(rows: list[dict], key: str) -> list[dict]:
        totals: dict[str, float] = {}
        for row in rows:
            totals[row[key]] = totals.get(row[key], 0.0) + row["valor"]
        total = sum(totals.values()) or 1
        return [
            {"categoria": k, "valor": round(v / total * 100, 1)}
            for k, v in sorted(totals.items(), key=lambda item: -item[1])
        ]

    pop_total = sum(m["populacao"] for m in municipios)
    receita_total_all = sum(m["receita"] for m in municipios)
    com_pib = [m for m in municipios if "pib" in m]
    pib_pc = sum(m["pib"] for m in com_pib) * 1_000_000 / max(1, sum(m["populacaoPibAno"] for m in com_pib))
    transf_total = sum(r["valor"] for r in receitas_mun if r["origem"] in TRANSFERENCIAS)
    saude_total = sum(r["valor"] for r in despesas_mun if r["funcao"] == "Saúde")
    educ_total = sum(r["valor"] for r in despesas_mun if r["funcao"] == "Educação")
    pontualidades = [m["transparencia"] for m in municipios if m["transparencia"] is not None]
    exercicio_ref = max(exercicios_usados)
    pib_ano_ref = max((m["pibAno"] for m in com_pib), default=None)

    def brl(v: float) -> str:
        return "R$ " + f"{v:,.0f}".replace(",", ".")

    indicadores_socio = [
        {"nome": "População monitorada", "valor": f"{pop_total / 1_000_000:.1f} mi".replace(".", ","), "delta": f"{len(municipios)} municípios", "descricao": "Estimativa de população residente do IBGE"},
        {"nome": "PIB per capita", "valor": brl(pib_pc), "delta": f"ano {pib_ano_ref}", "descricao": "PIB municipal a preços correntes dividido pela população (IBGE)"},
        {"nome": "Receita per capita", "valor": brl(receita_total_all * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Receita orçamentária líquida declarada na DCA (SICONFI)"},
        {"nome": "Dependência de transferências", "valor": f"{transf_total / max(receita_total_all, 1) * 100:.1f}%".replace(".", ","), "delta": f"exercício {exercicio_ref}", "descricao": "FPM, ICMS, Fundeb, SUS, convênios e royalties sobre a receita total"},
        {"nome": "Saúde per capita", "valor": brl(saude_total * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Despesa empenhada na função Saúde (SICONFI)"},
        {"nome": "Educação per capita", "valor": brl(educ_total * 1_000_000 / max(pop_total, 1)), "delta": f"exercício {exercicio_ref}", "descricao": "Despesa empenhada na função Educação (SICONFI)"},
    ]
    if pontualidades:
        indicadores_socio.append({"nome": "Pontualidade SICONFI", "valor": f"{sum(pontualidades) / len(pontualidades):.0f}/100", "delta": f"exercício {exercicio_ref}", "descricao": "Entregas de RREO, RGF, DCA e MSC dentro do prazo legal"})

    fontes = [
        {"id": "ibge", "nome": "IBGE (Localidades e Agregados)", "orgao": "IBGE", "periodicidade": "Anual", "ultimaAtualizacao": hoje},
        {"id": "siconfi", "nome": "SICONFI (DCA e extrato de entregas)", "orgao": "Secretaria do Tesouro Nacional", "periodicidade": "Anual", "ultimaAtualizacao": hoje},
    ]
    if fpm_serie:
        fontes.append({"id": "tesouro-transferencias", "nome": "Transferências constitucionais", "orgao": "Tesouro Transparente", "periodicidade": "Mensal", "ultimaAtualizacao": hoje})

    cobertura = "Completa" if len(municipios) == len(pairs) and fpm_serie else "Parcial"

    return {
        "municipios": municipios,
        "alertas": [],
        "contratos": [],
        "serieReceitaDespesa": serie_receita_despesa,
        "composicaoDespesas": composicao(despesas_mun, "funcao"),
        "composicaoReceitas": composicao(receitas_mun, "origem"),
        "fpmSerie": fpm_serie,
        "indicadoresSocio": indicadores_socio,
        "relatorios": [],
        "fontesDados": fontes,
        "receitasMunicipais": receitas_mun,
        "despesasMunicipais": despesas_mun,
        "contratosMunicipais": [],
        "indicadoresMunicipais": indicadores,
        "seriesHistoricasMunicipais": series,
        "metadata": {
            "dataAtualizacao": hoje,
            "cobertura": cobertura,
            "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "exercicioFiscal": exercicio_ref,
            "fontes": [f["id"] for f in fontes],
            "camposSimulados": CAMPOS_SIMULADOS,
        },
    }


def main(argv: list[str] | None = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Gera o snapshot público do Observa Brasil.")
    parser.add_argument("--config", default=str(Path(__file__).resolve().parent.parent / "municipios.json"))
    parser.add_argument("--out", default="public/data/snapshot.json")
    parser.add_argument("--ano-base", type=int, default=date.today().year - 1, help="Último exercício da DCA a tentar")
    parser.add_argument("--limite", type=int, default=0, help="Processa só os N primeiros municípios (teste)")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    pairs = [tuple(p) for p in json.loads(Path(args.config).read_text(encoding="utf-8"))["municipios"]]
    if args.limite:
        pairs = pairs[: args.limite]
    snapshot = build_snapshot(pairs, ano_base=args.ano_base)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log.info("Snapshot com %d municípios gravado em %s", len(snapshot["municipios"]), out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
