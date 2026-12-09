#!/usr/bin/env bash
# Sonda temporária: baixa amostras das APIs públicas para conferir o formato real.
set -u
mkdir -p probe
get() { name="$1"; url="$2"; code=$(curl -sS -L -m 90 -A "observa-brasil-etl" -o "probe/$name" -w "%{http_code}" "$url" || echo ERR); echo "$code $name $url" | tee -a probe/_index.txt; }
IBGE=https://servicodados.ibge.gov.br/api
get idhm_1.json "$IBGE/v1/pesquisas/37/periodos/all/indicadores/30255/resultados/3550308"
get idhm_2.json "$IBGE/v1/pesquisas/37/periodos/-/indicadores/30255/resultados/3550308"
get idhm_3.json "$IBGE/v1/pesquisas/37/indicadores/30255/resultados/3550308"
get idhm_4.json "$IBGE/v1/pesquisas/37/periodos/2010/resultados/3550308"
get idhm_5.json "$IBGE/v1/pesquisas/37/periodos/2010/indicadores/30255/resultados/355030"
get pesq37_per.json "$IBGE/v1/pesquisas/37/periodos"
curl -sS -m 90 "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=af4e7c47-2132-4d9a-bd7c-34e28a210b03" -o probe/ckan_full.json
python3 - <<'PY' > probe/ckan_latest.txt
import json
r=json.load(open('probe/ckan_full.json'))['result']['resources']
csv=[x for x in r if x['format'].upper()=='CSV']
for x in csv[-6:]: print(x['name'], x['url'], x.get('last_modified'), x.get('created'))
print(len(csv))
PY
cat probe/ckan_latest.txt
url=$(tail -2 probe/ckan_latest.txt | head -1 | awk '{print $2}')
get fpm_latest.csv "$url"
head -c 3000 probe/fpm_latest.csv > probe/fpm_latest_head.csv
grep -i "s.o paulo" probe/fpm_latest.csv | head -40 > probe/fpm_sp.csv || true
file probe/fpm_latest.csv >> probe/_index.txt
rm -f probe/fpm_latest.csv probe/ckan_full.json
ls -la probe
