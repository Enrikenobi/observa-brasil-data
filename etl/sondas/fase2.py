"""Sonda temporária da fase 2 (rodada 2): CAPAG, emendas e RGF semestral."""
import json, urllib.parse, urllib.request, collections, csv, io, zipfile, re
import xml.etree.ElementTree as ET

UA = {"User-Agent": "observa-brasil-etl/sonda"}
SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"
CKAN = "https://www.tesourotransparente.gov.br/ckan/api/3/action"
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        return r.read()


def sec(t):
    print("\n" + "=" * 20, t, "=" * 20, flush=True)


def xlsx_rows(raw, limit=8):
    z = zipfile.ZipFile(io.BytesIO(raw))
    print("  partes:", [n for n in z.namelist() if "sheet" in n or "shared" in n])
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    print("  abas:", [s.get("name") for s in wb.find("m:sheets", NS)])
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = sheet.find("m:sheetData", NS).findall("m:row", NS)
    print("  linhas:", len(rows))
    for row in rows[:limit]:
        vals = []
        for c in row.findall("m:c", NS):
            v = c.find("m:v", NS)
            t = c.get("t")
            if t == "s" and v is not None:
                vals.append(shared[int(v.text)])
            elif t == "inlineStr":
                vals.append("".join(x.text or "" for x in c.iter("{%s}t" % NS["m"])))
            else:
                vals.append(v.text if v is not None else "")
        print("   ", c.get("r") if False else "", vals[:20])


def capag():
    for pid in ["capag-municipios", "capag-estados"]:
        pkg = json.loads(get(f"{CKAN}/package_show?id={pid}"))["result"]
        sec(f"{pid}: {len(pkg['resources'])} recursos")
        for r in pkg["resources"]:
            print(f"  - {r['name']} [{r['format']}] criado={r.get('created')} {r['url']}")
        ultimo = [r for r in pkg["resources"] if (r.get("format") or "").upper() in ("XLSX", "CSV")][-1]
        sec(f"amostra {ultimo['name']}")
        raw = get(ultimo["url"])
        if ultimo["url"].lower().endswith(".csv"):
            text = raw.decode("utf-8-sig", errors="replace")
            for line in text.splitlines()[:8]:
                print("   ", line[:300])
        else:
            xlsx_rows(raw)


def emendas():
    sec("emendas CSV completo")
    raw = get("https://www.tesourotransparente.gov.br/ckan/dataset/83e419da-1552-46bf-bfc3-05160b2c46c9/resource/66d69917-a5d8-4500-b4b2-ef1f5d062430/download/emendas-parlamentares.csv")
    print("  bytes:", len(raw))
    text = raw.decode("utf-8-sig", errors="replace") if raw[:3] == b"\xef\xbb\xbf" or b"\xc3" in raw[:20000] else raw.decode("latin-1")
    rows = list(csv.reader(io.StringIO(text), delimiter=";"))
    print("  cabeçalho:", rows[0], "linhas:", len(rows) - 1)
    h = {n: i for i, n in enumerate(rows[0])}
    for col in ["Ano", "Tipo Ente", "Nome Emenda", "Transferência Especial", "Categoria Econômica Despesa"]:
        print(f"  {col}:", collections.Counter(r[h[col]] for r in rows[1:] if len(r) > h[col]).most_common(20))
    tot = collections.defaultdict(float)
    for r in rows[1:]:
        if len(r) > h["Valor"] and r[h["Tipo Ente"]] == "Município":
            v = r[h["Valor"]].replace(".", "").replace(",", ".") if "," in r[h["Valor"]] else r[h["Valor"]]
            tot[r[h["Ano"]]] += float(v or 0)
    print("  total municípios por ano (R$ bi):", {k: round(v / 1e9, 2) for k, v in sorted(tot.items())})
    print("  últimas linhas:", rows[-3:])
    sem_ibge = sum(1 for r in rows[1:] if len(r) > h["Código IBGE"] and not r[h["Código IBGE"]].strip())
    print("  sem código IBGE:", sem_ibge)


def rgf_semestral():
    for ente in ["3500105", "3100104", "2200053"]:
        sec(f"extrato {ente} 2025 (RGF)")
        url = f"{SICONFI}/extrato_entregas?id_ente={ente}&an_referencia=2025"
        items = json.loads(get(url)).get("items", [])
        for i in items:
            if "Gestão Fiscal" in i.get("entregavel", ""):
                print("   ", i.get("instituicao"), i.get("periodicidade"), i.get("periodo"), i.get("data_status"), i.get("status_relatorio"))
        for per, nr in [("Q", 3), ("S", 2)]:
            u = f"{SICONFI}/rgf?" + urllib.parse.urlencode({"an_exercicio": 2025, "in_periodicidade": per, "nr_periodo": nr, "co_tipo_demonstrativo": "RGF", "no_anexo": "RGF-Anexo 01", "co_esfera": "M", "co_poder": "E", "id_ente": ente}, quote_via=urllib.parse.quote)
            n = len(json.loads(get(u)).get("items", []))
            u2 = u.replace("co_tipo_demonstrativo=RGF", "co_tipo_demonstrativo=RGF%20Simplificado")
            n2 = len(json.loads(get(u2)).get("items", []))
            print(f"   {per}{nr}: RGF={n} simplificado={n2}")
    sec("RGF simplificado amostra 2200053")
    u = f"{SICONFI}/rgf?" + urllib.parse.urlencode({"an_exercicio": 2025, "in_periodicidade": "S", "nr_periodo": 2, "co_tipo_demonstrativo": "RGF Simplificado", "co_esfera": "M", "co_poder": "E", "id_ente": "2200053"}, quote_via=urllib.parse.quote)
    items = json.loads(get(u)).get("items", [])
    print(len(items))
    for i in items[:80]:
        print("   ", i.get("anexo"), "|", i.get("coluna"), "|", i.get("cod_conta"), "|", i.get("valor"))


for b in [capag, emendas, rgf_semestral]:
    try:
        b()
    except Exception as e:
        print("ERRO", b.__name__, repr(e))
