"""Sonda temporária: TabNet por município."""
import logging, re, sys
sys.path.insert(0, "etl")
logging.basicConfig(level=logging.INFO)
from observa_etl import datasus

form = datasus._abrir(f"{datasus.TABNET}/deftohtm.exe?sim/cnv/inf10br.def")
print("anos inf:", datasus.anos_disponiveis(form, "infbr"))
resp = datasus._abrir(f"{datasus.TABNET}/tabcgi.exe?sim/cnv/inf10br.def",
                      datasus.corpo(datasus.filtros(form), "Óbitos_p/Residênc", "infbr24.dbf"))
i = resp.find("<PRE>"); print("PRE @", i); print(resp[i:i+1500] if i >= 0 else resp[:3000])
for serie in ("obitos_infantis", "nascidos_vivos"):
    for ano in (2024, 2025):
        d = datasus.buscar(serie, ano)
        print(serie, ano, len(d), sum(d.values()), list(d.items())[:3])
