"""Carga dos contratos completos no Postgres (Neon) para a busca do site.

Os arquivos estáticos guardam só resumos; o banco guarda todos os contratos de prefeituras,
para buscar por empresa, CNPJ ou palavra do objeto. O schema está em etl/sql/001_contratos.sql.
Só esta etapa usa dependência externa (psycopg), instalada no job do GitHub Actions.
"""

from __future__ import annotations

import gzip
import json
import logging
from pathlib import Path

from .contratos import FRACAO_SUSPEITA

log = logging.getLogger("observa_etl")

COLUNAS = ("id", "ibge", "ano", "data_assinatura", "fornecedor_ni", "fornecedor_nome", "tipo_pessoa", "valor", "categoria", "objeto", "compra")


def gravar_linhas(caminho: Path, linhas: list[tuple]) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(caminho, "wt", encoding="utf-8") as f:
        for linha in linhas:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
    log.info("Banco: %d contratos gravados em %s", len(linhas), caminho)


def ler_linhas(caminho: Path):
    with gzip.open(caminho, "rt", encoding="utf-8") as f:
        for texto in f:
            if texto.strip():
                yield tuple(json.loads(texto))


def linhas_municipios(base: dict, partes: list[dict], ano: int | None) -> list[tuple]:
    from .build import receitas_do_ano

    receitas = receitas_do_ano(partes, ano)
    return [(int(m["codigo"]), m["nome"], m["uf"], receitas.get(m["codigo"])) for m in base["municipios"]]


def carregar(url: str, arquivos: list[Path], municipios: list[tuple] | None) -> None:
    import psycopg

    with psycopg.connect(url, autocommit=False) as conn:
        with conn.cursor() as cur:
            if municipios:
                cur.execute("create temp table m_tmp (like municipios) on commit drop")
                with cur.copy("copy m_tmp (ibge, nome, uf, receita) from stdin") as cp:
                    for linha in municipios:
                        cp.write_row(linha)
                cur.execute(
                    "insert into municipios select * from m_tmp on conflict (ibge) do update "
                    "set nome = excluded.nome, uf = excluded.uf, receita = coalesce(excluded.receita, municipios.receita)"
                )
                log.info("Banco: %d municípios", len(municipios))
            for arquivo in arquivos:
                cur.execute(f"create temp table c_tmp as select {', '.join(COLUNAS)} from contratos limit 0")
                n = 0
                with cur.copy(f"copy c_tmp ({', '.join(COLUNAS)}) from stdin") as cp:
                    for linha in ler_linhas(arquivo):
                        cp.write_row(linha)
                        n += 1
                # O mesmo contrato pode aparecer duas vezes na paginação do PNCP: fica a última versão.
                cur.execute(
                    f"insert into contratos ({', '.join(COLUNAS)}) "
                    f"select distinct on (id) {', '.join(COLUNAS)} from c_tmp order by id "
                    "on conflict (id) do update set "
                    + ", ".join(f"{c} = excluded.{c}" for c in COLUNAS if c != "id")
                )
                cur.execute("drop table c_tmp")
                conn.commit()
                log.info("Banco: %s com %d contratos", arquivo.name, n)
            # Mesma regra de contratos.e_suspeito: maior que a receita do ano, ou mais de 20% dela
            # sem ser concessão/PPP. Quase sempre é erro de digitação no PNCP.
            regra = (
                "(m.receita is not null and (c.valor > m.receita or (c.valor > %(fracao)s * m.receita "
                "and coalesce(c.objeto, '') !~* 'concess|parceria p[uú]blico|\\mppp\\M')))"
            )
            cur.execute(
                f"update contratos c set suspeito = {regra} from municipios m "
                f"where m.ibge = c.ibge and c.suspeito is distinct from {regra}",
                {"fracao": FRACAO_SUSPEITA},
            )
            log.info("Banco: %d contratos com marca de suspeito atualizada", cur.rowcount)
            cur.execute("select count(*), pg_size_pretty(pg_database_size(current_database())) from contratos")
            total, tamanho = cur.fetchone()
            log.info("Banco: %d contratos no total, banco com %s", total, tamanho)
        conn.commit()
