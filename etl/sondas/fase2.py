"""Sonda temporária da fase 2 (rodada 3): RGF Simplificado."""
import json, urllib.parse, urllib.request, collections
SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt"
for ente in ["3500105", "3100104"]:
    u = f"{SICONFI}/rgf?" + urllib.parse.urlencode({"an_exercicio": 2025, "in_periodicidade": "S", "nr_periodo": 2, "co_tipo_demonstrativo": "RGF Simplificado", "co_esfera": "M", "co_poder": "E", "id_ente": ente}, quote_via=urllib.parse.quote)
    items = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "observa-sonda"}), timeout=120).read()).get("items", [])
    print("\n=====", ente, len(items))
    print(collections.Counter(i.get("anexo") for i in items))
    for i in items:
        print("   ", i.get("anexo"), "|", i.get("coluna"), "|", i.get("conta"), "|", i.get("cod_conta"), "|", i.get("valor"))
