"""SICONFI (Tesouro Nacional): Declaração de Contas Anuais (DCA) e extrato de entregas."""

from __future__ import annotations

import calendar
import re
import urllib.parse
from datetime import date

from .http import fetch_json

BASE = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"

ANEXO_RECEITAS = "DCA-Anexo I-C"
ANEXO_DESPESAS_FUNCAO = "DCA-Anexo I-E"


def fetch_paginated(path: str, params: dict) -> list[dict]:
    items: list[dict] = []
    offset = 0
    while True:
        query = urllib.parse.urlencode({**params, "offset": offset}, quote_via=urllib.parse.quote)
        payload = fetch_json(f"{BASE}/{path}?{query}")
        page = payload.get("items", [])
        items.extend(page)
        if not payload.get("hasMore") or not page:
            return items
        offset += len(page)


def fetch_dca(codigo: str, exercicio: int, anexo: str) -> list[dict]:
    return fetch_paginated("dca", {"an_exercicio": exercicio, "no_anexo": anexo, "id_ente": codigo})


def fetch_extrato(codigo: str, ano: int) -> list[dict]:
    return fetch_paginated("extrato_entregas", {"id_ente": codigo, "an_referencia": ano})


# --------------------------------------------------------------------------- receitas

def net_by_account(rows: list[dict]) -> dict[str, float]:
    """Receita líquida por conta: realizada bruta menos deduções (FUNDEB e outras)."""
    out: dict[str, float] = {}
    for row in rows:
        coluna = row.get("coluna", "")
        if coluna.startswith("Receitas Brutas"):
            sign = 1
        elif "Dedu" in coluna:
            sign = -1
        else:
            continue
        code = row["cod_conta"]
        out[code] = out.get(code, 0.0) + sign * float(row.get("valor") or 0)
    return out


# Contas do ementário de receitas usadas para cada origem do contrato do frontend.
ORIGEM_CONTAS: dict[str, list[str]] = {
    "FPM": ["RO1.7.1.1.51.0.0"],
    "ICMS": ["RO1.7.2.1.50.0.0"],
    "IPTU": ["RO1.1.1.2.50.0.0"],
    # Para municípios, "Impostos sobre a Produção e Circulação" é o ISS.
    "ISS": ["RO1.1.1.4.00.0.0"],
    "Fundeb": ["RO1.7.5.1.00.0.0", "RO1.7.1.5.00.0.0"],
    "SUS": ["RO1.7.1.3.00.0.0", "RO1.7.2.3.00.0.0", "RO2.4.1.1.00.0.0"],
    "Convênios": ["RO1.7.1.7.00.0.0", "RO1.7.2.4.00.0.0"],
    "Royalties": ["RO1.7.1.2.00.0.0", "RO1.7.2.2.00.0.0"],
}
TOTAL_RECEITAS = "ReceitasExcetoIntraOrcamentarias"
# "De onde vem cada R$ 100": blocos da receita líquida por quem paga.
FONTE_CONTAS: dict[str, list[str]] = {
    "uniao": ["RO1.7.1.0.00.0.0", "RO2.4.1.0.00.0.0"],
    "estado": ["RO1.7.2.0.00.0.0", "RO2.4.2.0.00.0.0"],
    # Fundeb: fundo estadual formado por impostos do estado e dos municípios, redistribuído por aluno.
    "fundeb": ["RO1.7.5.1.00.0.0"],
    "emprestimos": ["RO2.1.0.0.00.0.0"],
}
RECEITA_PROPRIA_CONTAS = [
    "RO1.1.0.0.00.0.0",  # impostos, taxas e contribuições de melhoria
    "RO1.2.0.0.00.0.0",  # contribuições
    "RO1.3.0.0.00.0.0",  # patrimonial
    "RO1.4.0.0.00.0.0",  # agropecuária
    "RO1.5.0.0.00.0.0",  # industrial
    "RO1.6.0.0.00.0.0",  # serviços
    "RO1.9.0.0.00.0.0",  # outras receitas correntes
]


def summarize_receitas(rows: list[dict]) -> dict | None:
    net = net_by_account(rows)
    if TOTAL_RECEITAS not in net:
        return None
    total = net[TOTAL_RECEITAS]
    origens = {
        origem: sum(net.get(code, 0.0) for code in codes) for origem, codes in ORIGEM_CONTAS.items()
    }
    origens["Outras"] = max(0.0, total - sum(origens.values()))
    propria = sum(net.get(code, 0.0) for code in RECEITA_PROPRIA_CONTAS)
    fontes = {"propria": propria}
    fontes.update({fonte: sum(net.get(code, 0.0) for code in codes) for fonte, codes in FONTE_CONTAS.items()})
    fontes["outras"] = total - sum(fontes.values())
    return {
        "total": total,
        "origens": origens,
        "receitaPropria": propria,
        "fontes": fontes,
    }


# --------------------------------------------------------------------------- despesas

FUNCAO_MAP = {
    "04": "Administração",
    "08": "Assistência Social",
    "10": "Saúde",
    "12": "Educação",
    "13": "Cultura",
    "15": "Infraestrutura",  # Urbanismo
    "16": "Infraestrutura",  # Habitação
    "17": "Infraestrutura",  # Saneamento
    "26": "Transporte",
}
FUNCAO_RE = re.compile(r"^(\d{2}) - ")
TOTAL_DESPESAS = "Despesas Exceto Intraorçamentárias"
COLUNA_DESPESA = "Despesas Empenhadas"


def summarize_despesas(rows: list[dict]) -> dict | None:
    total = None
    legislativa = 0.0
    funcoes: dict[str, float] = {}
    for row in rows:
        if row.get("coluna") != COLUNA_DESPESA:
            continue
        conta = row.get("conta", "").strip()
        valor = float(row.get("valor") or 0)
        if conta == TOTAL_DESPESAS:
            total = valor
            continue
        match = FUNCAO_RE.match(conta)
        if match and match.group(1) == "01":
            legislativa += valor
        if match and match.group(1) in FUNCAO_MAP:
            key = FUNCAO_MAP[match.group(1)]
            funcoes[key] = funcoes.get(key, 0.0) + valor
    if total is None:
        return None
    funcoes["Outras"] = max(0.0, total - sum(funcoes.values()))
    # Função 01 (Legislativa): o custo da câmara, usado em "a receita própria paga a estrutura?".
    return {"total": total, "funcoes": funcoes, "legislativa": legislativa}


# --------------------------------------------------------------------------- RGF

def rgf_periodicidade(extrato: list[dict]) -> str:
    """Q (quadrimestral, RGF completo) ou S (semestral, RGF Simplificado), pelo extrato da prefeitura."""
    for item in extrato:
        if "Prefeitura" in (item.get("instituicao") or "") and (item.get("entregavel") or "").startswith("Relatório de Gestão Fiscal"):
            return item.get("periodicidade") or "Q"
    return "Q"


def fetch_rgf(codigo: str, ano: int, periodicidade: str = "Q", esfera: str = "M") -> list[dict]:
    """RGF do último período do ano (3º quadrimestre ou 2º semestre), Poder Executivo, todos os anexos."""
    params = {
        "an_exercicio": ano,
        "in_periodicidade": periodicidade,
        "nr_periodo": 3 if periodicidade == "Q" else 2,
        "co_tipo_demonstrativo": "RGF" if periodicidade == "Q" else "RGF Simplificado",
        "co_esfera": esfera,
        "co_poder": "E",
        "id_ente": codigo,
    }
    rows = fetch_paginated("rgf", params)
    if rows or periodicidade != "Q":
        return rows
    # Alguns entes só respondem com o anexo explícito.
    out: list[dict] = []
    for anexo in ("RGF-Anexo 01", "RGF-Anexo 02", "RGF-Anexo 05"):
        out.extend(fetch_paginated("rgf", {**params, "no_anexo": anexo}))
    return out


def summarize_rgf(rows: list[dict]) -> dict | None:
    """Pessoal sobre a RCL, caixa livre depois dos restos a pagar e dívida, em reais e %."""
    out: dict[str, float] = {}
    divida: dict[str, float] = {}
    for row in rows:
        cod = row.get("cod_conta") or ""
        coluna = row.get("coluna") or ""
        conta = (row.get("conta") or "").strip()
        anexo = row.get("anexo") or ""
        try:
            valor = float(row.get("valor"))
        except (TypeError, ValueError):
            continue
        if anexo == "RGF-Anexo 01":
            if cod == "DespesaComPessoalTotal":
                out["pessoalPct" if coluna.startswith("%") else "pessoal"] = valor
            elif cod == "LimiteMaximoDespesaComPessoalTotal" and coluna.startswith("%"):
                out["pessoalLimitePct"] = valor
            elif cod == "ReceitaCorrenteLiquidaAjustada":
                out["rcl"] = valor
        elif anexo == "RGF-Anexo 05" and cod == "DisponibilidadeDeCaixaLiquidaAposRP":
            if conta.startswith("TOTAL DOS RECURSOS NÃO VINCULADOS"):
                out["caixaLivre"] = valor
            elif conta.startswith("TOTAL (IV)"):
                out["caixaTotal"] = valor
        elif anexo == "RGF-Anexo 02" and cod == "PercentualDaDCLSobreARCL" and coluna.startswith("Até o"):
            divida[coluna] = valor
    if divida:
        # A última coluna "Até o 3º Quadrimestre" / "Até o 2º Semestre" é o fim do ano.
        out["dividaPct"] = divida[max(divida)]
    return out or None


# --------------------------------------------------------------------------- pontualidade

def _end_of_month(year: int, month: int) -> date:
    return date(year, month, calendar.monthrange(year, month)[1])


def _add_days(day: date, days: int) -> date:
    return date.fromordinal(day.toordinal() + days)


def _deadline(entregavel: str, periodicidade: str, periodo: int, ano: int) -> date | None:
    if entregavel.startswith("Relatório Resumido"):
        return _add_days(_end_of_month(ano, periodo * 2), 30)
    if entregavel.startswith("Relatório de Gestão Fiscal"):
        months = 4 if periodicidade == "Q" else 6
        return _add_days(_end_of_month(ano, periodo * months), 30)
    if entregavel.startswith("Balanço Anual"):
        return date(ano + 1, 4, 30)
    if entregavel == "MSC Agregada":
        month = periodo + 1
        return _end_of_month(ano + (month > 12), (month - 1) % 12 + 1)
    return None


def pontualidade_score(items: list[dict], ano: int) -> float | None:
    """Índice 0-100 de entregas obrigatórias da prefeitura ao SICONFI no ano.

    Conta RREO (6 bimestres), RGF (3 quadrimestres ou 2 semestres), DCA e MSC mensal.
    Entrega no prazo vale 1, fora do prazo 0,5, ausência 0. Retificações (RE) não
    guardam a data original, então contam como entregues no prazo.
    """
    prefeitura = [i for i in items if "Prefeitura" in (i.get("instituicao") or "")]
    if not prefeitura:
        return None
    rgf_periodicidade = next(
        (i["periodicidade"] for i in prefeitura if i["entregavel"].startswith("Relatório de Gestão Fiscal")),
        "Q",
    )
    expected = {("Relatório Resumido de Execução Orçamentária", p) for p in range(1, 7)}
    expected |= {("Relatório de Gestão Fiscal", p) for p in range(1, (3 if rgf_periodicidade == "Q" else 2) + 1)}
    expected |= {("Balanço Anual (DCA)", 1)}
    expected |= {("MSC Agregada", p) for p in range(1, 13)}

    credit: dict[tuple[str, int], float] = {}
    for item in prefeitura:
        key = (item["entregavel"], int(item["periodo"]))
        if key not in expected:
            continue
        if item.get("status_relatorio") == "RE":
            value = 1.0
        else:
            deadline = _deadline(item["entregavel"], item["periodicidade"], key[1], ano)
            delivered = date.fromisoformat((item.get("data_status") or "9999-12-31")[:10])
            value = 1.0 if deadline is None or delivered <= deadline else 0.5
        credit[key] = max(credit.get(key, 0.0), value)
    return round(100 * sum(credit.values()) / len(expected), 1)
