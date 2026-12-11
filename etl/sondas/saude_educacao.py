"""Sonda temporária: mortalidade infantil (DATASUS/TabNet)."""
import re, urllib.request

UA = {"User-Agent": "observa-brasil-etl/1.0"}

def tenta(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
            b = r.read()
        print(f"OK {len(b)} bytes  {url}")
        return b
    except Exception as e:
        print(f"ERRO {url}: {e}")

for d in ("sim/cnv/inf10br.def", "sinasc/cnv/nvbr.def"):
    t = (tenta(f"http://tabnet.datasus.gov.br/cgi/deftohtm.exe?{d}") or b"").decode("latin-1")
    for nome in ("Linha", "Coluna", "Incremento", "Arquivos", "SFaixa_et", "SFx"):
        i = t.lower().find(f'name="{nome.lower()}')
        if i < 0:
            i = t.lower().find(f"name={nome.lower()}")
        print(f"--- {nome} @ {i}")
        if i >= 0:
            print(re.sub(r"\s+", " ", t[i:i + 900]))
