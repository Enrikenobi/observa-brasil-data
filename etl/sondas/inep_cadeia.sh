#!/usr/bin/env bash
# Sonda: o servidor do INEP não envia o certificado intermediário. Busca o intermediário pela URL
# "CA Issuers" (AIA) do próprio certificado e verifica a cadeia completa contra as raízes do sistema.
set -u
host=download.inep.gov.br
for t in 1 2 3; do
  echo | timeout 30 openssl s_client -connect $host:443 -servername $host -showcerts > /tmp/sc.txt 2>&1
  grep -q "BEGIN CERTIFICATE" /tmp/sc.txt && break; sleep 5
done
grep -E "^ *[0-9] s:|^ *i:|Verify return|errno|error" /tmp/sc.txt | head
openssl x509 -in /tmp/sc.txt -outform PEM > /tmp/folha.pem
openssl x509 -in /tmp/folha.pem -noout -subject -issuer
aia=$(openssl x509 -in /tmp/folha.pem -noout -ext authorityInfoAccess | grep -o 'http[^ ]*' | head -1)
echo "AIA: $aia"
curl -sS "$aia" -o /tmp/inter.raw && (openssl x509 -inform DER -in /tmp/inter.raw -out /tmp/inter.pem 2>/dev/null || cp /tmp/inter.raw /tmp/inter.pem)
openssl x509 -in /tmp/inter.pem -noout -subject -issuer
cat /etc/ssl/certs/ca-certificates.crt /tmp/inter.pem > /tmp/cadeia.pem
for ano in 2025 2023; do
  for etapa in anos_iniciais anos_finais; do
    url="https://$host/ideb/resultados/divulgacao_${etapa}_municipios_${ano}.zip"
    curl -sS --cacert /tmp/cadeia.pem -o /tmp/x.zip -w "%{http_code} %{size_download} $url\n" "$url"
    [ "$etapa" = anos_iniciais ] && unzip -l /tmp/x.zip 2>/dev/null | tail -5
  done
done
