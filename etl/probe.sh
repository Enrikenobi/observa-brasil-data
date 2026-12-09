#!/usr/bin/env bash
# Sonda temporária: baixa amostras das APIs públicas para conferir o formato real.
set -u
mkdir -p probe
get() { name="$1"; url="$2"; code=$(curl -sS -L -m 90 -A "observa-brasil-etl" -o "probe/$name" -w "%{http_code}" "$url" || echo ERR); echo "$code $name $url" | tee -a probe/_index.txt; }
IBGE=https://servicodados.ibge.gov.br/api
get loc_mun.json "$IBGE/v1/localidades/municipios/3550308"
get pop_6579_meta.json "$IBGE/v3/agregados/6579/metadados"
get pop_6579.json "$IBGE/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6%5B3550308,2304400%5D"
get pop_4709.json "$IBGE/v3/agregados/4709/periodos/-1/variaveis/93?localidades=N6%5B3550308%5D"
get pib_5938_meta.json "$IBGE/v3/agregados/5938/metadados"
get pib_5938.json "$IBGE/v3/agregados/5938/periodos/-1/variaveis?localidades=N6%5B3550308%5D"
get idhm_a.json "$IBGE/v1/pesquisas/37/periodos/2010/indicadores/30255/resultados/3550308"
get idhm_b.json "$IBGE/v1/pesquisas/indicadores/30255/resultados/3550308"
get pesq37_ind.json "$IBGE/v1/pesquisas/37/indicadores"
TT=https://apidatalake.tesouro.gov.br/ords/siconfi/tt
get anexos.json "$TT/anexos-relatorios"
get dca2025_ic.json "$TT/dca?an_exercicio=2025&no_anexo=DCA-Anexo%20I-C&id_ente=3550308"
get dca2025_ie.json "$TT/dca?an_exercicio=2025&no_anexo=DCA-Anexo%20I-E&id_ente=3550308"
get dca2024_ic_small.json "$TT/dca?an_exercicio=2024&no_anexo=DCA-Anexo%20I-C&id_ente=2304400"
get extrato.json "$TT/extrato_entregas?id_ente=3550308&an_referencia=2025"
AP=https://apiapex.tesouro.gov.br/aria/v1/transferencias_constitucionais/custom
get tc_base.json "$AP/"
get tc_transf.json "$AP/transferencias"
get tc_mun.json "$AP/municipios?p_nome=Fortaleza"
get tc_por_mun.json "$AP/por_municipio?p_ano=2025&p_mes=1"
get tc_por_mun2.json "$AP/tc_por_municipio?p_ano=2025&p_mes=1"
get tc_meta.pdf "https://www.tesourotransparente.gov.br/ckan/dataset/894a4dad-f306-4717-a417-ea54349376ba/resource/96567b6b-9148-423a-b8e2-6c1cfdc1bc26/download/metadados-apitransferenciasconstitucionais.pdf"
get ckan_mun.json "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=af4e7c47-2132-4d9a-bd7c-34e28a210b03"
ls -la probe
