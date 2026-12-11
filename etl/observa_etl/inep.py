"""IDEB por município (INEP).

O servidor download.inep.gov.br não envia o certificado intermediário (RNP ICPEdu, emitido pela
GlobalSign). O ETL baixa esse intermediário do endereço da própria GlobalSign indicado no
certificado (AIA) e verifica a cadeia completa contra as raízes do sistema: a verificação de TLS
continua ligada.
"""

from __future__ import annotations

import io
import logging
import ssl
import time
import urllib.request
import zipfile

from . import xlsx

log = logging.getLogger("observa_etl")

USER_AGENT = "observa-brasil-etl/1.0 (+https://github.com/Enrikenobi/observa-brasil-data)"
INTERMEDIARIO = "http://secure.globalsign.com/cacert/rnpicpedugr46ovtlsca2025.crt"
BASE = "https://download.inep.gov.br/ideb/resultados"
ETAPAS = ("anos_iniciais", "anos_finais")


def _contexto() -> ssl.SSLContext:
    req = urllib.request.Request(INTERMEDIARIO, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as r:
        der = r.read()
    ctx = ssl.create_default_context()
    ctx.load_verify_locations(cadata=der if not der.startswith(b"-----") else der.decode())
    return ctx


def baixar_planilha(etapa: str, ano: int, ctx: ssl.SSLContext | None = None) -> bytes:
    ctx = ctx or _contexto()
    url = f"{BASE}/divulgacao_{etapa}_municipios_{ano}.zip"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for tentativa in range(6):
        try:
            with urllib.request.urlopen(req, timeout=300, context=ctx) as r:
                z = zipfile.ZipFile(io.BytesIO(r.read()))
            break
        except (ConnectionError, OSError) as erro:
            # O servidor do INEP às vezes derruba a conexão no handshake; tenta de novo.
            if isinstance(erro, ssl.SSLCertVerificationError) or tentativa == 5:
                raise
            log.warning("INEP %s %s: %s; nova tentativa", etapa, ano, erro)
            time.sleep(10 * (tentativa + 1))
    nome = next(n for n in z.namelist() if n.endswith(".xlsx"))
    return z.read(nome)
