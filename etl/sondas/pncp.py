"""Sonda temporária: PNCP (contratações por inexigibilidade, shows). Imprime amostras no log."""
import collections, json, re, sys, time, urllib.parse, urllib.request

UA = {"User-Agent": "observa-brasil-etl/sonda", "Accept": "application/json"}
BASE = "https://pncp.gov.br/api/consulta/v1"
SHOW = re.compile(r"\b(show|shows|apresenta[cç][aã]o art[ií]stica|apresenta[cç][oõ]es art[ií]sticas|atra[cç][aã]o art[ií]stica|banda|cantor|cantora|dupla sertaneja|artista)\b", re.I)


def get(path, **params):
    url = f"{BASE}/{path}?" + urllib.parse.urlencode(params)
    t = time.monotonic()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
            raw = r.read()
            print(f"{r.status} {len(raw)}B {time.monotonic()-t:.1f}s {url}")
            return json.loads(raw) if raw else {}
    except Exception as e:
        print("ERRO", url, e, getattr(e, "read", lambda: b"")()[:300])
        return {}


def sec(t):
    print("\n" + "=" * 20, t, "=" * 20, flush=True)


sec("contratacoes/publicacao modalidade 9 (inexigibilidade), MG, 1 mês")
d = get("contratacoes/publicacao", dataInicial="20251001", dataFinal="20251031", codigoModalidadeContratacao=9, uf="MG", pagina=1, tamanhoPagina=50)
print({k: v for k, v in d.items() if k != "data"})
itens = d.get("data") or []
if itens:
    print(json.dumps(itens[0], ensure_ascii=False, indent=1)[:3000])
amparo = collections.Counter()
esfera = collections.Counter()
shows = []
paginas = min(d.get("totalPaginas") or 1, 20)
for p in range(1, paginas + 1):
    if p > 1:
        itens = (get("contratacoes/publicacao", dataInicial="20251001", dataFinal="20251031", codigoModalidadeContratacao=9, uf="MG", pagina=p, tamanhoPagina=50) or {}).get("data") or []
    for it in itens:
        a = it.get("amparoLegal") or {}
        amparo[(a.get("codigo"), (a.get("nome") or "")[:60])] += 1
        esfera[(it.get("orgaoEntidade") or {}).get("esferaId")] += 1
        if SHOW.search(it.get("objetoCompra") or ""):
            shows.append((it.get("unidadeOrgao", {}).get("municipioNome"), it.get("valorTotalHomologado") or it.get("valorTotalEstimado"), (it.get("objetoCompra") or "")[:140], a.get("codigo")))
print("amparo", amparo.most_common(15))
print("esfera", esfera)
print("shows", len(shows))
for s in shows[:25]:
    print(" ", s)

sec("codigoMunicipioIbge filtro")
d = get("contratacoes/publicacao", dataInicial="20250101", dataFinal="20251231", codigoModalidadeContratacao=9, codigoMunicipioIbge="3106200", pagina=1, tamanhoPagina=10)
print({k: v for k, v in d.items() if k != "data"})

sec("contratos (sem filtro de município)")
d = get("contratos", dataInicial="20251001", dataFinal="20251001", pagina=1, tamanhoPagina=10)
print({k: v for k, v in d.items() if k != "data"})
if d.get("data"):
    print(json.dumps(d["data"][0], ensure_ascii=False, indent=1)[:2000])

sec("volume nacional inexigibilidade 2025")
d = get("contratacoes/publicacao", dataInicial="20250101", dataFinal="20250131", codigoModalidadeContratacao=9, pagina=1, tamanhoPagina=50)
print("jan/2025", {k: v for k, v in d.items() if k != "data"})
