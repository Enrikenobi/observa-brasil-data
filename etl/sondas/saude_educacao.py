"""Sonda temporária: IDEB (INEP) e mortalidade infantil (DATASUS/TabNet)."""
import io, re, sys, urllib.parse, urllib.request, zipfile

UA = {"User-Agent": "observa-brasil-etl/1.0"}

def get(url, data=None):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.status, r.headers.get("Content-Type"), r.read()

def tenta(url, data=None):
    try:
        s, ct, b = get(url, data)
        print(f"OK {s} {ct} {len(b)} bytes  {url}")
        return b
    except Exception as e:
        print(f"ERRO {url}: {e}")

print("== IDEB")
for ano in (2025, 2023):
    for etapa in ("anos_iniciais", "anos_finais", "ensino_medio"):
        b = tenta(f"https://download.inep.gov.br/ideb/resultados/divulgacao_{etapa}_municipios_{ano}.zip")
        if b and etapa == "anos_iniciais":
            z = zipfile.ZipFile(io.BytesIO(b))
            print("  arquivos:", z.namelist())
for u in ("https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados",):
    b = tenta(u)
    if b:
        print("  links:", sorted(set(re.findall(rb'https?://download\.inep\.gov\.br/[^"\' <>]+', b)))[:40])

print("== TabNet")
for d in ("sim/cnv/inf10br.def", "sim/cnv/obt10br.def", "sinasc/cnv/nvbr.def"):
    b = tenta(f"http://tabnet.datasus.gov.br/cgi/deftohtm.exe?{d}")
    if not b:
        continue
    t = b.decode("latin-1")
    for nome in ("Linha", "Coluna", "Incremento", "Arquivos"):
        m = re.search(rf'<select[^>]*name="{nome}"[^>]*>(.*?)</select>', t, re.S | re.I)
        if m:
            print(f"  {nome}:", re.findall(r'value="([^"]*)"', m.group(1))[:25])
    sels = re.findall(r'<select[^>]*name="(S[^"]+)"', t, re.I)
    print("  filtros:", sels[:30])
    m = re.search(r'<select[^>]*name="SFaixa_Et[^"]*"[^>]*>(.*?)</select>', t, re.S | re.I)
    if m: print("  faixa:", re.findall(r'value="([^"]*)"[^>]*>([^<]*)', m.group(1))[:20])
    print("  action:", re.findall(r'<form[^>]*action="([^"]+)"', t, re.I))
