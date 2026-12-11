"""Sondagem 2: colunas completas, tabela TSE->IBGE, tipos de eleição e RGF simplificado do Legislativo."""
import csv, io, json, time, urllib.request, zipfile
from collections import Counter

def get(url, timeout=300):
    req = urllib.request.Request(url, headers={"User-Agent": "observa-brasil-etl"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()

TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
z = zipfile.ZipFile(io.BytesIO(get(f"{TSE}/municipio_tse_ibge/municipio_tse_ibge.zip")))
print("tse_ibge:", z.namelist())
for n in z.namelist():
    if n.lower().endswith(".csv"):
        raw = z.read(n)
        txt = raw.decode("latin-1")
        linhas = txt.splitlines()
        print(n, len(linhas)); print("\n".join(linhas[:4]))

for ano in (2024, 2020, 2016, 2012, 2008):
    z = zipfile.ZipFile(io.BytesIO(get(f"{TSE}/consulta_cand/consulta_cand_{ano}.zip")))
    tipos = Counter(); cpf = Counter(); cab = None
    for n in z.namelist():
        if not n.endswith(".csv") or "BRASIL" in n: continue
        with z.open(n) as f:
            r = csv.reader(io.TextIOWrapper(f, encoding="latin-1"), delimiter=";")
            cab = next(r)
            for l in r:
                d = dict(zip(cab, l))
                if d["DS_CARGO"].upper() == "PREFEITO":
                    tipos[(d["NM_TIPO_ELEICAO"], d.get("DS_ELEICAO","")[:40], d["DS_SIT_TOT_TURNO"])] += 1
                cpf[d["NR_CPF_CANDIDATO"][:2] if d["NR_CPF_CANDIDATO"].startswith("-") else "ok"] += 1
    print(f"\n== {ano} colunas:", cab)
    print("cpf:", cpf.most_common(4))
    for k, v in tipos.most_common(30): print("  ", k, v)

SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"
for ente in (3101409, 3100104, 2927408):
    for per, tipo, nr in (("S", "RGF%20Simplificado", 2), ("Q", "RGF", 3)):
        url = (f"{SICONFI}/rgf?an_exercicio=2024&in_periodicidade={per}&nr_periodo={nr}&co_tipo_demonstrativo={tipo}"
               f"&co_esfera=M&co_poder=L&id_ente={ente}")
        try:
            itens = json.loads(get(url, 60))["items"]
            print(ente, per, len(itens), "itens", sorted({i.get("anexo") for i in itens}), sorted({i.get("instituicao","")[:50] for i in itens}))
            for it in itens:
                if it.get("cod_conta") in ("DespesaComPessoalTotal", "LimiteMaximoDespesaComPessoalTotal"):
                    print("   ", it.get("anexo"), it.get("cod_conta"), "|", it.get("coluna"), "|", it.get("valor"))
        except Exception as e:
            print("FALHOU", ente, per, e)
