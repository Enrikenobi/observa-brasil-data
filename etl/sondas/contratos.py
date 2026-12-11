"""Sonda temporária: endpoint de contratos do PNCP (volume e campos)."""
import json, time, urllib.parse, urllib.request

BASE = "https://pncp.gov.br/api/consulta/v1"

def get(path, params):
    url = f"{BASE}/{path}?" + urllib.parse.urlencode(params)
    t = time.time()
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "observa-brasil-etl/1.0"}), timeout=180) as r:
        b = r.read()
    print(f"{time.time()-t:.1f}s {len(b)} bytes {url}")
    return json.loads(b) if b.strip() else {}

for tam in (50, 500):
    try:
        d = get("contratos", {"dataInicial": "20251014", "dataFinal": "20251014", "pagina": 1, "tamanhoPagina": tam})
        print("totalRegistros", d.get("totalRegistros"), "totalPaginas", d.get("totalPaginas"))
    except Exception as e:
        print("ERRO", tam, e)
d = get("contratos", {"dataInicial": "20251014", "dataFinal": "20251014", "pagina": 1, "tamanhoPagina": 50})
item = d["data"][0]
print(json.dumps(item, ensure_ascii=False, indent=1)[:4000])
esferas = {}
for it in d["data"]:
    e = (it.get("orgaoEntidade") or {}).get("esferaId"); esferas[e] = esferas.get(e, 0) + 1
print("esferas", esferas)
# Filtro por UF/município existe?
for extra in ({"uf": "MG"}, {"codigoMunicipioIbge": "3106200"}):
    try:
        d2 = get("contratos", {"dataInicial": "20251014", "dataFinal": "20251014", "pagina": 1, "tamanhoPagina": 50, **extra})
        print(extra, "total", d2.get("totalRegistros"))
    except Exception as e:
        print("ERRO", extra, e)
# Um mês inteiro
d = get("contratos", {"dataInicial": "20251001", "dataFinal": "20251031", "pagina": 1, "tamanhoPagina": 50})
print("outubro/2025 total", d.get("totalRegistros"), d.get("totalPaginas"))
