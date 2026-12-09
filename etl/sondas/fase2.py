"""Sonda temporária da fase 2: imprime amostras das fontes novas no log do Actions."""
import json, sys, urllib.parse, urllib.request, collections, csv, io, zipfile

UA = {"User-Agent": "observa-brasil-etl/sonda"}
SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"
CKAN = "https://www.tesourotransparente.gov.br/ckan/api/3/action"


def get(url, limit=None):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read(limit) if limit else r.read()


def sec(t):
    print("\n" + "=" * 20, t, "=" * 20, flush=True)


def siconfi(path, **params):
    url = f"{SICONFI}/{path}?" + urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
    try:
        data = json.loads(get(url))
    except Exception as e:
        print("ERRO", url, e)
        return []
    items = data.get("items", [])
    print(f"{url}\n  -> {len(items)} itens, hasMore={data.get('hasMore')}")
    return items


def resumo(items, campos=("anexo", "coluna", "conta", "cod_conta")):
    if not items:
        return
    print("  chaves:", sorted(items[0].keys()))
    for campo in campos:
        if campo in items[0]:
            vals = collections.Counter(i.get(campo) for i in items)
            print(f"  {campo} ({len(vals)} distintos):")
            for v, n in list(vals.items())[:60]:
                print(f"    {n:4d}  {v}")


def tentar(bloco):
    try:
        bloco()
    except Exception as e:
        print("ERRO no bloco:", repr(e))


def rgf():
    for ente in ["3550308", "3500105", "2211001"]:
        for per, nr in [("Q", 3), ("S", 2)]:
            for anexo in ["RGF-Anexo 01", "RGF-Anexo 05"]:
                sec(f"RGF {ente} {per}{nr} {anexo}")
                items = siconfi("rgf", an_exercicio=2025, in_periodicidade=per, nr_periodo=nr,
                                co_tipo_demonstrativo="RGF", no_anexo=anexo, co_esfera="M", co_poder="E", id_ente=ente)
                resumo(items, ("coluna", "conta", "cod_conta"))
                if items:
                    for i in items[:5]:
                        print("   ", json.dumps(i, ensure_ascii=False)[:400])


def rgf_estado():
    for anexo in ["RGF-Anexo 01", "RGF-Anexo 02"]:
        sec(f"RGF estado SP {anexo}")
        items = siconfi("rgf", an_exercicio=2025, in_periodicidade="Q", nr_periodo=3, co_tipo_demonstrativo="RGF",
                        no_anexo=anexo, co_esfera="E", co_poder="E", id_ente="35")
        resumo(items, ("coluna", "conta"))


def dca_extra():
    for anexo in ["DCA-Anexo I-AB", "DCA-Anexo I-G", "DCA-Anexo I-D"]:
        sec(f"DCA 3500105 2024 {anexo}")
        items = siconfi("dca", an_exercicio=2024, no_anexo=anexo, id_ente="3500105")
        resumo(items, ("coluna", "conta", "cod_conta"))
    sec("DCA estado 35 2024 I-C")
    items = siconfi("dca", an_exercicio=2024, no_anexo="DCA-Anexo I-C", id_ente="35")
    print("  amostra:", [i.get("cod_conta") for i in items[:20]])
    sec("DCA 3500105 2024 I-C contas 1.7 e 2.4")
    items = siconfi("dca", an_exercicio=2024, no_anexo="DCA-Anexo I-C", id_ente="3500105")
    for i in items:
        c = i.get("cod_conta", "")
        if (c.startswith("RO1.7") or c.startswith("RO2.4")) and i.get("coluna", "").startswith("Receitas Brutas"):
            print("   ", c, "|", i.get("conta"), "|", i.get("valor"))


def rreo():
    sec("RREO 3500105 2025 6º bim anexo 06")
    items = siconfi("rreo", an_exercicio=2025, nr_periodo=6, co_tipo_demonstrativo="RREO",
                    no_anexo="RREO-Anexo 06", co_esfera="M", id_ente="3500105")
    resumo(items, ("coluna", "conta"))


def ckan():
    for q in ["capag", "capacidade de pagamento", "emendas", "transferencias especiais", "arrecadacao"]:
        sec(f"CKAN package_search {q}")
        data = json.loads(get(f"{CKAN}/package_search?" + urllib.parse.urlencode({"q": q, "rows": 8})))
        for p in data["result"]["results"]:
            print(f"* {p['name']} | {p['title']} | id={p['id']} | modificado={p.get('metadata_modified')}")
            for r in p.get("resources", [])[:12]:
                print(f"    - {r.get('name')} [{r.get('format')}] {r.get('url')}")


def amostra_recursos():
    for q in ["capag", "emendas"]:
        data = json.loads(get(f"{CKAN}/package_search?" + urllib.parse.urlencode({"q": q, "rows": 3})))
        for p in data["result"]["results"][:2]:
            for r in p.get("resources", []):
                fmt = (r.get("format") or "").upper()
                if fmt not in ("CSV", "XLSX", "ZIP", "JSON"):
                    continue
                sec(f"amostra {q}: {r.get('name')} [{fmt}]")
                try:
                    raw = get(r["url"], 4_000_000 if fmt != "ZIP" else None)
                    if fmt == "ZIP":
                        z = zipfile.ZipFile(io.BytesIO(raw))
                        print("  zip:", z.namelist()[:10])
                        raw = z.read(z.namelist()[0])[:200000]
                    if fmt == "XLSX":
                        print("  xlsx de", len(raw), "bytes")
                        continue
                    text = raw.decode("utf-8", errors="replace") if b"\xc3" in raw[:5000] else raw.decode("latin-1")
                    for line in text.splitlines()[:6]:
                        print("   ", line[:400])
                except Exception as e:
                    print("  ERRO", e)
                break


def transferencias_itens():
    sec("CSV mensal de transferências: itens e transferências distintos")
    pkg = json.loads(get(f"{CKAN}/package_show?id=af4e7c47-2132-4d9a-bd7c-34e28a210b03"))
    res = [r for r in pkg["result"]["resources"] if (r.get("format") or "").upper() == "CSV"]
    res.sort(key=lambda r: r.get("name", ""))
    r = res[-1]
    print("arquivo:", r["name"], r["url"])
    text = get(r["url"]).decode("latin-1")
    rows = list(csv.reader(io.StringIO(text), delimiter=";"))
    print("cabeçalho:", rows[0])
    pares = collections.Counter((row[7].strip(), row[8].strip()) for row in rows[1:] if len(row) >= 9)
    for (item, tr), n in sorted(pares.items()):
        print(f"   {n:5d}  item={item} | transferencia={tr}")


for bloco in [ckan, amostra_recursos, transferencias_itens, rgf, rgf_estado, dca_extra, rreo]:
    tentar(bloco)
