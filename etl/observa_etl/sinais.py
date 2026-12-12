"""Sinais de alerta, fase 1: o que o próprio PNCP diz sobre cada contratação da prefeitura.

Três sinais, todos declarados pela prefeitura no PNCP, sem cruzamento com outras bases:

* contratação sem licitação: modalidade dispensa (8) ou inexigibilidade (9), com o artigo da lei
  que a prefeitura citou (o "amparo legal");
* orçamento sigiloso: a prefeitura marcou a contratação como parcial ou totalmente sigilosa
  (Lei 14.133/2021, art. 24). O valor do contrato continua público; o que fica oculto é a
  estimativa de preço da contratação;
* o link direto para a página do contrato no PNCP (o site antes abria a página da contratação,
  que mostra "sigiloso" no lugar do valor estimado e confundia).

Etapas (workflow .github/workflows/sinais.yml):

* `compras`: lê no PNCP as dispensas e inexigibilidades publicadas num mês, em todo o país, e
  fica só com as de órgãos municipais. A API de contratações não traz o campo de sigilo na
  listagem, só modalidade e amparo legal.
* `publicar`: (1) cruza essas contratações com todos os contratos do ano no banco (Neon), por
  SQL no próprio banco, e conta por cidade quantos contratos saíram sem licitação; (2) consulta
  no PNCP o detalhe da contratação de cada contrato que o site lista (os maiores de cada cidade),
  que traz modalidade, amparo e sigilo; (3) grava public/data/v2/sinais/municipios/{ibge}.json.

Linguagem: os textos descrevem o fato e o motivo legal declarado. Nada aqui afirma irregularidade;
dispensa e inexigibilidade são previstas em lei.
"""

from __future__ import annotations

import argparse
import calendar
import gzip
import json
import logging
import os
import re
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

from .http import fetch_bytes

log = logging.getLogger("observa_etl")

BASE = "https://pncp.gov.br/api/consulta/v1"
TAMANHO_PAGINA = 50  # máximo aceito pela API de contratações
MODALIDADES = {8: "Dispensa", 9: "Inexigibilidade"}
# orcamentoSigilosoCodigo no detalhe da contratação: 1 sem sigilo, 2 parcial, 3 total.
SIGILO = {2: "parcial", 3: "total"}
_CONTROLE = re.compile(r"^(\d{14})-(\d)-(\d+)/(\d{4})$")


# --------------------------------------------------------------------------- regras puras

def motivo(nome: str | None, descricao: str | None) -> str | None:
    """Rótulo curto do amparo legal citado pela prefeitura, para a etiqueta do site.

    Lê a descrição oficial do amparo no PNCP (vale para a Lei 14.133 e a 8.666). Sem rótulo
    conhecido, o site mostra só o artigo.
    """
    texto = f"{nome or ''} {descricao or ''}".lower()
    if "emergência" in texto or "emergencia" in texto or "calamidade" in texto:
        return "emergência ou calamidade"
    if "valores inferiores" in texto or "pequeno valor" in texto:
        return "valor baixo"
    if "artístic" in texto or "artistic" in texto:
        return "artista"
    if "exclusiv" in texto:
        return "fornecedor exclusivo"
    if "notória especialização" in texto or "técnico especializad" in texto or "tecnico especializad" in texto:
        return "serviço técnico especializado"
    if "credenciamento" in texto:
        return "credenciamento"
    if "imóve" in texto or "imove" in texto:
        return "compra ou aluguel de imóvel"
    return None


def compra_municipal(item: dict) -> tuple[str, list] | None:
    """Uma contratação da listagem -> (número de controle, [modalidade, amparo]), só de prefeitura."""
    if (item.get("orgaoEntidade") or {}).get("esferaId") != "M":
        return None
    ident = item.get("numeroControlePNCP")
    mod = item.get("modalidadeId")
    if not ident or not _CONTROLE.match(ident) or mod not in MODALIDADES:
        return None
    amparo = (item.get("amparoLegal") or {}).get("codigo")
    return ident, [mod, amparo]


def chave_compra(ident: str) -> tuple[int, int, int] | None:
    """'04274064000131-1-000001/2025' -> (4274064000131, 2025, 1), como no banco."""
    m = _CONTROLE.match(ident or "")
    if not m:
        return None
    return int(m.group(1)), int(m.group(4)), int(m.group(3))


def id_contrato(orgao: int, ano: int, seq: int) -> str:
    return f"{orgao:014d}-2-{seq:06d}/{ano}"


def detalhe_compra(item: dict) -> dict:
    """Detalhe de uma contratação (API de consulta) -> o que o site mostra."""
    amparo = item.get("amparoLegal") or {}
    return {
        "mod": item.get("modalidadeId"),
        "modalidade": item.get("modalidadeNome"),
        "lei": amparo.get("nome"),
        "motivo": motivo(amparo.get("nome"), amparo.get("descricao")),
        "sigilo": SIGILO.get(item.get("orcamentoSigilosoCodigo")),
        "conferido": True,
    }


def detalhe_da_listagem(valor: list, amparos: dict[int, list]) -> dict:
    """Dispensa ou inexigibilidade lida na listagem: modalidade e amparo, sem o campo de sigilo."""
    mod, amparo = valor[0], valor[1]
    nome, descricao = (amparos.get(amparo) or [None, None])[:2]
    return {"mod": mod, "modalidade": MODALIDADES.get(mod), "lei": nome, "motivo": motivo(nome, descricao), "sigilo": None}


def detalhe_publicado(s: dict) -> dict | None:
    """Volta um contrato já publicado com detalhe conferido para o formato do cache (não reconsulta)."""
    if not s.get("conferido") or not s.get("pncp"):
        return None
    mod = {"Dispensa": 8, "Inexigibilidade": 9}.get(s.get("modalidade") or "") if s.get("semLicitacao") else None
    return {"mod": mod, "modalidade": s.get("modalidade"), "lei": s.get("lei"), "motivo": s.get("motivo"),
            "sigilo": s.get("sigilo"), "conferido": True}


def sinais_contrato(c: dict, det: dict | None, contrato: str | None) -> dict:
    """Um contrato da lista de maiores da cidade -> sinais publicados (só o que se sabe).

    A lista sai na mesma ordem de contratosPncp.maiores; `ni` ajuda o site a não trocar contratos
    de mesma contratação e mesmo valor."""
    out: dict = {"pncp": c.get("pncp"), "valor": c.get("valor")}
    if c.get("ni"):
        out["ni"] = c["ni"]
    if contrato:
        out["contrato"] = contrato
    if det:
        if det.get("modalidade"):
            out["modalidade"] = det["modalidade"]
        if det.get("mod") in MODALIDADES:
            out["semLicitacao"] = True
            if det.get("lei"):
                out["lei"] = det["lei"]
            if det.get("motivo"):
                out["motivo"] = det["motivo"]
        if det.get("sigilo"):
            out["sigilo"] = det["sigilo"]
        if det.get("conferido"):
            out["conferido"] = True  # o sigilo foi conferido no detalhe da contratação
    return out


def resumo_cidade(linhas: list[tuple], amparos: dict[int, list]) -> dict:
    """Linhas (mod, amparo, quantidade, valor) de uma cidade -> resumo de contratos sem licitação.

    mod 0 = contrato cuja contratação não está entre as dispensas e inexigibilidades lidas (houve
    licitação, ou a contratação foi publicada antes do período lido).
    """
    total_q = sum(q for _, _, q, _ in linhas)
    total_v = sum(v for _, _, _, v in linhas)
    por_mod = {8: [0, 0.0], 9: [0, 0.0]}
    motivos: dict[str, list] = {}
    for mod, amparo, q, v in linhas:
        if mod not in por_mod:
            continue
        por_mod[mod][0] += q
        por_mod[mod][1] += v
        nome, descricao = (amparos.get(amparo) or [None, None])[:2]
        rotulo = motivo(nome, descricao) or "outros motivos"
        m = motivos.setdefault(rotulo, [0, 0.0])
        m[0] += q
        m[1] += v
    sem_q = por_mod[8][0] + por_mod[9][0]
    sem_v = por_mod[8][1] + por_mod[9][1]
    return {
        "total": {"quantidade": total_q, "valor": round(total_v, 2)},
        "semLicitacao": {
            "quantidade": sem_q,
            "valor": round(sem_v, 2),
            "dispensa": {"quantidade": por_mod[8][0], "valor": round(por_mod[8][1], 2)},
            "inexigibilidade": {"quantidade": por_mod[9][0], "valor": round(por_mod[9][1], 2)},
            "motivos": [
                {"motivo": k, "quantidade": q, "valor": round(v, 2)}
                for k, (q, v) in sorted(motivos.items(), key=lambda kv: -kv[1][1])
            ],
        },
    }


# --------------------------------------------------------------------------- PNCP

def _get(path: str, params: dict | None = None, timeout: int = 180) -> dict:
    url = f"{BASE}/{path}" + ("?" + urllib.parse.urlencode(params) if params else "")
    raw = fetch_bytes(url, use_cache=False, timeout=timeout, retries=8)
    return json.loads(raw) if raw.strip() else {}


def build_compras_mes(ano: int, mes: int, *, buscar=_get) -> dict:
    """Dispensas e inexigibilidades municipais publicadas no mês -> {"compras", "amparos"}."""
    inicio = date(ano, mes, 1)
    fim = min(date(ano, mes, calendar.monthrange(ano, mes)[1]), date.today())
    compras: dict[str, list] = {}
    amparos: dict[int, list] = {}
    falhas: list[str] = []
    for mod in MODALIDADES:
        params = {
            "dataInicial": inicio.strftime("%Y%m%d"),
            "dataFinal": fim.strftime("%Y%m%d"),
            "codigoModalidadeContratacao": mod,
            "tamanhoPagina": TAMANHO_PAGINA,
        }
        pagina, total = 1, 0
        while True:
            data = _pagina(buscar, {**params, "pagina": pagina}, total)
            if data is None:  # página fora do ar mesmo depois das novas tentativas: segue sem ela
                falhas.append(f"{mod}:{pagina}")
                pagina += 1
                continue
            for item in data.get("data") or []:
                if r := compra_municipal(item):
                    compras[r[0]] = r[1]
                    a = item.get("amparoLegal") or {}
                    if a.get("codigo") is not None:
                        amparos[a["codigo"]] = [a.get("nome"), (a.get("descricao") or "")[:300]]
            total = data.get("totalPaginas") or total
            if pagina % 100 == 0:
                log.info("PNCP %s %d-%02d: página %d de %d", MODALIDADES[mod], ano, mes, pagina, total)
            if pagina >= total:
                break
            pagina += 1
    if falhas:
        log.warning("PNCP %d-%02d: %d páginas puladas (%s)", ano, mes, len(falhas), ", ".join(falhas[:20]))
    log.info("PNCP %d-%02d: %d contratações municipais sem licitação", ano, mes, len(compras))
    return {"ano": ano, "mes": mes, "compras": compras, "amparos": amparos, "falhas": falhas}


def _pagina(buscar, params: dict, total: int, tentativas: int = 3, espera: float = 120.0) -> dict | None:
    """Uma página da listagem. O PNCP às vezes fica fora do ar (503) por minutos: tenta de novo
    depois de uma pausa e, se não voltar, pula a página (a contagem de "sem licitação" é um mínimo).
    Sem saber o total de páginas (primeira página), a falha derruba o mês."""
    for i in range(tentativas):
        try:
            return buscar("contratacoes/publicacao", params)
        except RuntimeError as e:
            log.warning("PNCP página %s: %s", params.get("pagina"), e)
            if i + 1 < tentativas:
                time.sleep(espera)
    if not total:
        raise RuntimeError(f"PNCP fora do ar na primeira página: {params}")
    return None


def buscar_detalhes(compras: list[str], cache: dict, *, workers: int = 4, prazo: float | None = None) -> dict:
    """Detalhe de cada contratação que falta no cache. Para no prazo (epoch) e devolve o cache."""
    faltam = [c for c in compras if c not in cache and chave_compra(c)]
    log.info("Detalhes: %d no cache, %d por buscar", len(compras) - len(faltam), len(faltam))

    def um(ident: str):
        if prazo and time.time() > prazo:
            return ident, None
        orgao, ano, seq = chave_compra(ident)
        try:
            return ident, detalhe_compra(_get(f"orgaos/{orgao:014d}/compras/{ano}/{seq}", timeout=60))
        except Exception as e:  # noqa: BLE001 — uma contratação fora do ar não derruba a etapa
            log.warning("Detalhe %s: %s", ident, e)
            return ident, None

    feitos = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for ident, det in ex.map(um, faltam):
            if det is not None:
                cache[ident] = det
                feitos += 1
                if feitos % 2000 == 0:
                    log.info("Detalhes: %d de %d", feitos, len(faltam))
    log.info("Detalhes: %d novos", feitos)
    return cache


# --------------------------------------------------------------------------- banco (Neon)

SQL_RESUMO = """
select c.ibge, coalesce(s.mod, 0), coalesce(s.amparo, -1), count(*), sum(c.valor)
from contratos_pncp c
left join sl s on s.orgao = coalesce(c.compra_orgao, c.orgao) and s.ano = c.compra_ano and s.seq = c.compra_seq
where c.ano = %s and not c.suspeito
group by 1, 2, 3
"""

SQL_CONTRATOS = """
select m.k, c.orgao, c.ano_pncp, c.seq
from mx m
join contratos_pncp c on c.ibge = m.ibge and c.ano = %s and c.compra_ano = m.ano and c.compra_seq = m.seq
  and coalesce(c.compra_orgao, c.orgao) = m.orgao and c.valor = m.valor
join fornecedores f on f.id = c.fornecedor_id and f.ni = m.ni
order by m.k, c.orgao, c.ano_pncp, c.seq
"""


def consultar_banco(url: str, ano: int, compras: dict[str, list], maiores: list[tuple]) -> tuple[dict, dict]:
    """-> ({ibge: [(mod, amparo, q, v)]}, {chave do maior: [ids dos contratos]}). Cruzamento feito no banco.

    A mesma contratação pode gerar vários contratos de mesmo valor (ex.: dois fornecedores de uma
    ata): a chave inclui o fornecedor, e contratos idênticos até no fornecedor recebem um id cada.
    """
    import psycopg  # só no Actions

    resumo: dict[str, list] = {}
    contratos: dict[str, list[str]] = {}
    with psycopg.connect(url, connect_timeout=30) as conn:
        conn.execute("set statement_timeout = '15min'")
        if compras:  # sem as listagens (execução só de detalhes), não refaz a contagem
            conn.execute("create temp table sl (orgao bigint, ano int, seq int, mod smallint, amparo int)")
            with conn.cursor().copy("copy sl from stdin") as cp:
                for ident, (mod, amparo) in compras.items():
                    o, a, s = chave_compra(ident)
                    cp.write_row((o, a, s, mod, amparo))
            conn.execute("create index on sl (orgao, ano, seq)")
            conn.execute("analyze sl")
            for ibge, mod, amparo, q, v in conn.execute(SQL_RESUMO, (ano,)):
                resumo.setdefault(str(ibge), []).append((mod, amparo, q, float(v)))
        conn.execute("create temp table mx (k text, ibge int, orgao bigint, ano int, seq int, valor numeric(16, 2), ni text)")
        with conn.cursor().copy("copy mx from stdin") as cp:
            for linha in maiores:
                cp.write_row(linha)
        conn.execute("analyze mx")
        for k, orgao, ano_pncp, seq in conn.execute(SQL_CONTRATOS, (ano,)):
            contratos.setdefault(k, []).append(id_contrato(orgao, ano_pncp, seq))
    log.info("Banco: %d cidades no resumo, %d contratos ligados", len(resumo), len(contratos))
    return resumo, contratos


# --------------------------------------------------------------------------- publicar

def _chave_maior(ibge: str, c: dict) -> str:
    return f"{ibge}|{c.get('pncp')}|{c.get('valor')}|{c.get('ni') or ''}"


def publicar(data_dir: Path, partes: list[Path], out_dir: Path, cache_path: Path, *,
             banco_url: str | None, workers: int, prazo: float | None) -> int:
    compras: dict[str, list] = {}
    amparos: dict[int, list] = {}
    for p in partes:
        d = json.loads(p.read_text(encoding="utf-8"))
        compras.update(d["compras"])
        amparos.update({int(k): v for k, v in d["amparos"].items()})
    log.info("%d contratações sem licitação lidas de %d meses", len(compras), len(partes))

    cidades: dict[str, dict] = {}
    for f in sorted((data_dir / "municipios").glob("*.json")):
        cp = json.loads(f.read_text(encoding="utf-8")).get("contratosPncp")
        if cp and cp.get("maiores"):
            cidades[f.stem] = cp
    anos = {cp["ano"] for cp in cidades.values()}
    ano = max(anos) if anos else date.today().year

    maiores_mx = []
    vistos: set[str] = set()
    ordem: dict[str, tuple] = {}  # contratação -> (posição na lista da cidade, -valor): os primeiros antes
    for ibge, cp in cidades.items():
        for pos, c in enumerate(cp["maiores"]):
            ident = c.get("pncp") or ""
            m = _CONTROLE.match(ident)
            if not m:
                continue
            if m.group(2) == "1":
                ordem[ident] = min(ordem.get(ident, (pos, -c["valor"])), (pos, -c["valor"]))
                o, a, s = chave_compra(ident)
                k = _chave_maior(ibge, c)
                if k not in vistos:
                    vistos.add(k)
                    maiores_mx.append((k, int(ibge), o, a, s, c["valor"], c.get("ni")))
    lista_compras = sorted(ordem, key=lambda k: ordem[k])

    # Detalhes já conferidos: do cache do Actions e dos próprios arquivos publicados (assim uma
    # execução sem cache, como a primeira na main, não consulta de novo o que já foi publicado).
    cache: dict = {}
    if cache_path.exists():
        cache = json.loads(gzip.decompress(cache_path.read_bytes()))
    anteriores: dict[str, dict] = {}
    ids_anteriores: dict[str, str] = {}
    sinais_anteriores: dict[str, dict] = {}
    destino = out_dir / "municipios"
    for f in destino.glob("*.json") if destino.exists() else []:
        anterior = json.loads(f.read_text(encoding="utf-8"))
        anteriores[f.stem] = anterior
        for sc in anterior.get("contratos") or []:
            sinais_anteriores[_chave_maior(f.stem, sc)] = sc
            if sc.get("contrato"):
                ids_anteriores[_chave_maior(f.stem, sc)] = sc["contrato"]
            if (det := detalhe_publicado(sc)) and sc["pncp"] not in cache:
                cache[sc["pncp"]] = det
    # Taxa de pedidos do detalhe é baixa (a API devolve 429 depois de uns 10 seguidos): consulta
    # primeiro os contratos do topo de cada cidade, e o resto fica para as próximas execuções.
    cache = buscar_detalhes(lista_compras, cache, workers=workers, prazo=prazo)
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_bytes(gzip.compress(json.dumps(cache, ensure_ascii=False).encode()))

    resumo, ids = ({}, {})
    if banco_url:
        resumo, ids = consultar_banco(banco_url, ano, compras, maiores_mx)

    destino.mkdir(parents=True, exist_ok=True)
    gravados = set()
    for ibge, cp in cidades.items():
        contratos = []
        usados: dict[str, int] = {}
        for c in cp["maiores"]:
            ident = c.get("pncp") or ""
            m = _CONTROLE.match(ident)
            k = _chave_maior(ibge, c)
            n = usados[k] = usados.get(k, -1) + 1
            achados = ids.get(k) or []
            contrato = ident if m and m.group(2) == "2" else (achados[n] if n < len(achados) else None)
            if contrato is None and not ids and n == 0:
                contrato = ids_anteriores.get(k)  # sem banco nesta execução: mantém o já publicado
            det = cache.get(ident) or (detalhe_da_listagem(compras[ident], amparos) if ident in compras else None)
            if det is None and not compras and (ant := sinais_anteriores.get(_chave_maior(ibge, c))):
                # Execução só de detalhes: o que veio das listagens na execução anterior continua.
                contratos.append({**ant, **({"contrato": contrato} if contrato else {})})
                continue
            contratos.append(sinais_contrato(c, det, contrato))
        arquivo = {"ano": cp["ano"], "contratos": contratos}
        if ibge in resumo and cp["ano"] == ano:
            arquivo.update(resumo_cidade(resumo[ibge], amparos))
        elif not compras and (ant := anteriores.get(ibge)) and ant.get("ano") == cp["ano"] and ant.get("semLicitacao"):
            # Execução só de detalhes (sem ler as listagens): mantém a contagem anterior.
            arquivo.update({k: ant[k] for k in ("total", "semLicitacao") if k in ant})
        (destino / f"{ibge}.json").write_text(json.dumps(arquivo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        gravados.add(f"{ibge}.json")
    for velho in destino.glob("*.json"):
        if velho.name not in gravados:
            velho.unlink()
    com_det = sum(1 for c in lista_compras if c in cache)
    log.info("Sinais: %d cidades; detalhe de %d de %d contratações", len(gravados), com_det, len(lista_compras))
    return len(gravados)


def meses_do_ano(ano: int, antes: int = 3) -> list[str]:
    """Meses de publicação lidos para os contratos de `ano`: o ano e os `antes` meses anteriores
    (a contratação costuma ser publicada semanas antes do contrato)."""
    out = [f"{ano - 1}-{m:02d}" for m in range(13 - antes, 13)] if antes else []
    hoje = date.today()
    out += [f"{ano}-{m:02d}" for m in range(1, 13) if date(ano, m, 1) <= hoje]
    return out


# --------------------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    parser = argparse.ArgumentParser(prog="observa_etl.sinais")
    sub = parser.add_subparsers(dest="etapa", required=True)
    p_meses = sub.add_parser("meses", help="Meses a ler (JSON) para os contratos publicados no site")
    p_meses.add_argument("--data-dir", required=True)
    p_c = sub.add_parser("compras", help="Dispensas e inexigibilidades municipais de um mês")
    p_c.add_argument("--mes", required=True, help="AAAA-MM")
    p_c.add_argument("--out", required=True)
    p_p = sub.add_parser("publicar", help="Grava public/data/v2/sinais")
    p_p.add_argument("--data-dir", required=True)
    p_p.add_argument("--compras", nargs="*", default=[])
    p_p.add_argument("--out-dir", required=True)
    p_p.add_argument("--cache", required=True)
    p_p.add_argument("--workers", type=int, default=4)
    p_p.add_argument("--minutos", type=float, default=0, help="Prazo para os detalhes (0 = sem prazo)")
    args = parser.parse_args(argv)

    if args.etapa == "meses":
        anos = set()
        for f in (Path(args.data_dir) / "municipios").glob("*.json"):
            cp = json.loads(f.read_text(encoding="utf-8")).get("contratosPncp")
            if cp:
                anos.add(cp["ano"])
        print(json.dumps(meses_do_ano(max(anos) if anos else date.today().year)))
        return 0
    if args.etapa == "compras":
        ano, mes = (int(x) for x in args.mes.split("-"))
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(build_compras_mes(ano, mes), ensure_ascii=False), encoding="utf-8")
        return 0
    if args.etapa == "publicar":
        prazo = time.time() + args.minutos * 60 if args.minutos else None
        publicar(Path(args.data_dir), [Path(p) for p in args.compras if Path(p).exists()], Path(args.out_dir),
                 Path(args.cache), banco_url=os.environ.get("NEON_DATABASE_URL") or None,
                 workers=args.workers, prazo=prazo)
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
