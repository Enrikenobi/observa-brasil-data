"""Sonda temporária: estrutura da planilha do IDEB."""
import logging, sys
sys.path.insert(0, "etl")
logging.basicConfig(level=logging.INFO)
from observa_etl import inep, xlsx

ctx = inep._contexto()
raw = inep.baixar_planilha("anos_iniciais", 2025, ctx)
for nome, linhas in xlsx.sheets(raw):
    print("ABA", nome, len(linhas))
    for i, l in enumerate(linhas[:14]):
        print(i, [c[:40] for c in l][:60])
    redes = {}
    for l in linhas:
        if len(l) > 4: redes[l[3]] = redes.get(l[3], 0) + 1
    print("coluna 3:", sorted(redes.items(), key=lambda x: -x[1])[:10])
    print("ultimas:", [[c[:30] for c in l] for l in linhas[-4:]])
