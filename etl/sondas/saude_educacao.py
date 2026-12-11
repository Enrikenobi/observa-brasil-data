"""Sonda temporária: estrutura da planilha do IDEB."""
import sys
sys.path.insert(0, "etl")
from observa_etl import inep, xlsx

for nome, linhas in xlsx.sheets(inep.ler_zip("work/ideb_anos_iniciais_2025.zip")):
    print("ABA", nome, len(linhas))
    for i, l in enumerate(linhas[:14]):
        print(i, [c[:40] for c in l][:70])
    print("ultimas:", [[c[:30] for c in l] for l in linhas[-4:]])
