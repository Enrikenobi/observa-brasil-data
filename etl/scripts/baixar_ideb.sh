#!/usr/bin/env bash
# Baixa as planilhas municipais do IDEB do INEP.
# O servidor do INEP não envia o certificado intermediário (RNP ICPEdu, da GlobalSign): ele é
# baixado do endereço da GlobalSign que consta no certificado e a cadeia é verificada normalmente
# contra as raízes do sistema.
set -euo pipefail
ano=${1:?ano}
destino=${2:?pasta}
mkdir -p "$destino"
inter=$(mktemp)
curl -fsS --retry 5 http://secure.globalsign.com/cacert/rnpicpedugr46ovtlsca2025.crt -o "$inter.der"
openssl x509 -inform DER -in "$inter.der" -out "$inter.pem"
cat /etc/ssl/certs/ca-certificates.crt "$inter.pem" > "$inter.cadeia"
for etapa in anos_iniciais anos_finais; do
  curl -fsS --retry 6 --retry-all-errors --retry-delay 20 --connect-timeout 60 --cacert "$inter.cadeia" \
    -o "$destino/ideb_${etapa}_${ano}.zip" \
    "https://download.inep.gov.br/ideb/resultados/divulgacao_${etapa}_municipios_${ano}.zip"
  ls -l "$destino/ideb_${etapa}_${ano}.zip"
done
