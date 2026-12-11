"""IDEB por município (INEP).

O download fica em etl/scripts/baixar_ideb.sh (curl com novas tentativas: o servidor do INEP
derruba conexões com frequência). Aqui só se lê a planilha.
"""

from __future__ import annotations

import logging
import zipfile

from . import xlsx

log = logging.getLogger("observa_etl")

ETAPAS = ("anos_iniciais", "anos_finais")


def ler_zip(caminho) -> bytes:
    """Planilha .xlsx de dentro do zip baixado por etl/scripts/baixar_ideb.sh."""
    with zipfile.ZipFile(caminho) as z:
        nome = next(n for n in z.namelist() if n.endswith(".xlsx"))
        return z.read(nome)
