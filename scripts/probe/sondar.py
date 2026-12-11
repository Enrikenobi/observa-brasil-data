"""Sondagem: formato dos arquivos do TSE e do RGF do Legislativo no SICONFI."""
import csv, io, json, os, time, urllib.request, zipfile
from collections import Counter

def get(url, timeout=300):
    t = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": "observa-brasil-etl"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
    print(f"GET {url} -> {len(data)/1e6:.1f} MB em {time.time()-t:.0f}s", flush=True)
    return data

TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"

def sondar_zip(url, uf_pref="SP", amostra_linhas=2, contar=None):
    try:
        z = zipfile.ZipFile(io.BytesIO(get(url)))
    except Exception as e:
        print("FALHOU", url, e); return
    nomes = z.namelist()
    print("arquivos:", len(nomes), nomes[:6], "...")
    alvo = next((n for n in nomes if n.endswith(f"_{uf_pref}.csv")), None) or next((n for n in nomes if n.endswith(".csv")), None)
    if not alvo: return
    with z.open(alvo) as f:
        r = csv.reader(io.TextIOWrapper(f, encoding="latin-1"), delimiter=";")
        cab = next(r)
        print(alvo, "colunas:", cab)
        c = Counter(); n = 0
        for i, linha in enumerate(r):
            n += 1
            if i < amostra_linhas: print("  ex:", dict(zip(cab, linha)))
            if contar:
                c[tuple(linha[cab.index(k)] for k in contar if k in cab)] += 1
        print("  linhas:", n)
        for k, v in c.most_common(25): print("  ", k, v)

for ano in (2024, 2020, 2016, 2012, 2008):
    print(f"\n===== candidatos {ano} =====")
    sondar_zip(f"{TSE}/consulta_cand/consulta_cand_{ano}.zip", contar=["DS_CARGO", "DS_SIT_TOT_TURNO"],
               amostra_linhas=1 if ano == 2024 else 0)

print("\n===== bens 2024 =====")
sondar_zip(f"{TSE}/bem_candidato/bem_candidato_2024.zip", amostra_linhas=1)
print("\n===== votação nominal 2024 =====")
sondar_zip(f"{TSE}/votacao_candidato_munzona/votacao_candidato_munzona_2024.zip", amostra_linhas=1)

SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"
for ente, nome in ((3550308, "São Paulo"), (3106200, "BH"), (2211001, "Teresina"), (3101409, "pequeno MG")):
    for poder in ("L",):
        url = (f"{SICONFI}/rgf?an_exercicio=2024&in_periodicidade=Q&nr_periodo=3&co_tipo_demonstrativo=RGF"
               f"&no_anexo=RGF-Anexo%2001&co_esfera=M&co_poder={poder}&id_ente={ente}")
        try:
            itens = json.loads(get(url, 60))["items"]
            print(nome, poder, len(itens), "itens")
            for it in itens:
                if any(k in (it.get("conta") or "") for k in ("DESPESA TOTAL COM PESSOAL", "LIMITE", "RECEITA CORRENTE")):
                    print("   ", it.get("conta"), "|", it.get("coluna"), "|", it.get("valor"))
        except Exception as e:
            print("FALHOU", nome, poder, e)
