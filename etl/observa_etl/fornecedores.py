"""O que os dados oficiais mostram sobre os fornecedores das prefeituras (sinais de alerta, fases 2 e 3).

Fontes, todas oficiais e abertas:
- Receita Federal, dados abertos do CNPJ (Empresas, Estabelecimentos, Sócios): abertura, situação,
  capital social e quadro de sócios. Só os CNPJs que aparecem nos contratos publicados no site.
- CGU, CEIS e CNEP (Portal da Transparência): sanções que impedem ou punem empresas.
- TSE, candidatos de 2016 a 2024: sócio com o mesmo nome de um candidato. Até 2022 o TSE publicava
  o CPF completo; a Receita mostra 6 dígitos do CPF do sócio (***NNNNNN**). Quando os dois batem, o
  site diz "mesmo nome e mesmos dígitos do CPF". Sem CPF, só vale o mesmo nome na mesma cidade.

Nada vai para o banco: os arquivos brutos ficam no runner do Actions e o resultado é um JSON por
município em public/data/v2/sinais/fornecedores/{ibge}.json.

Etapas (python -m observa_etl.fornecedores <etapa>):
- mes: a versão mais recente dos arquivos da Receita (AAAA-MM).
- cnpjs: CNPJs dos fornecedores publicados (um por linha).
- receita --parte N: filtra Empresas{N}, Estabelecimentos{N} e Socios{N} já baixados.
- sancoes: CEIS e CNEP do dia mais recente publicado, só dos CNPJs da lista.
- publicar: junta tudo, casa sócios com candidatos do TSE e grava os arquivos por município.
"""

from __future__ import annotations

import argparse
import base64
import csv
import io
import json
import logging
import re
import urllib.request
import zipfile
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Iterable, Iterator

from .http import USER_AGENT, fetch_bytes
from .text import normalize_name

log = logging.getLogger(__name__)

RECEITA_SHARE = "YggdBLfdninEJX9"
RECEITA_DAV = "https://arquivos.receitafederal.gov.br/public.php/webdav"
TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
ANOS_TSE = (2016, 2018, 2020, 2022, 2024)

# Limites aprovados na proposta (11/12/2026).
DIAS_EMPRESA_NOVA = 183  # aberta até 6 meses antes da assinatura
VEZES_CAPITAL = 10  # contrato acima de 10 vezes o capital social
MAX_SOCIOS = 12  # sócios mostrados por empresa (o resto vira "e mais N")

SITUACAO = {"01": "nula", "02": "ativa", "03": "suspensa", "04": "inapta", "08": "baixada"}
PORTE = {"01": "micro empresa", "03": "empresa de pequeno porte", "05": "demais"}
TIPO_SOCIO = {"1": "PJ", "2": "PF", "3": "estrangeiro"}
ELEITO = {"ELEITO", "ELEITO POR QP", "ELEITO POR MÉDIA", "MÉDIA"}


# --------------------------------------------------------------------------- utilidades

def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def data_iso(value: str | None) -> str | None:
    """'20240131' ou '31/01/2024' -> '2024-01-31'."""
    v = (value or "").strip().strip('"')
    if re.fullmatch(r"\d{8}", v) and v != "00000000":
        try:
            return date(int(v[:4]), int(v[4:6]), int(v[6:])).isoformat()
        except ValueError:
            return None
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", v)
    if m:
        try:
            return date(int(m[3]), int(m[2]), int(m[1])).isoformat()
        except ValueError:
            return None
    return None


def numero_br(value: str | None) -> float | None:
    v = (value or "").strip().replace(".", "").replace(",", ".")
    try:
        return float(v)
    except ValueError:
        return None


def so_digitos(value: str | None) -> str:
    return re.sub(r"\D", "", value or "")


def cpf_meio(value: str | None) -> str | None:
    """Os 6 dígitos do meio do CPF (posições 4 a 9), que é o que a Receita mostra dos sócios."""
    d = so_digitos(value)
    if len(d) == 11:
        return d[3:9]
    if len(d) == 6 and (value or "").startswith("***"):
        return d
    return None


def mascarar_cpf(meio: str | None) -> str | None:
    return f"***.{meio[:3]}.{meio[3:]}-**" if meio and len(meio) == 6 else None


def linhas_csv_zip(path: Path, filtro: set[str] | None = None, largura: int = 8) -> Iterator[list[str]]:
    """Linhas de um ZIP da Receita (latin-1, ';', aspas). Com filtro, só as linhas cuja 1ª coluna
    (os 8 primeiros dígitos do CNPJ) está no conjunto; o teste vem antes do csv, que é o lento."""
    with zipfile.ZipFile(path) as zf:
        for nome in zf.namelist():
            with zf.open(nome) as handle:
                for raw in io.TextIOWrapper(handle, encoding="latin-1", newline=""):
                    if filtro is not None and raw[1:1 + largura] not in filtro:
                        continue
                    yield next(csv.reader([raw], delimiter=";"))


# --------------------------------------------------------------------------- CNPJs publicados

def cnpjs_publicados(data_dir: Path) -> list[str]:
    cnpjs: set[str] = set()
    for f in (data_dir / "municipios").glob("*.json"):
        cp = read_json(f).get("contratosPncp") or {}
        for chave in ("fornecedores", "maiores"):
            for item in cp.get(chave) or []:
                ni = so_digitos(item.get("ni"))
                if len(ni) == 14:
                    cnpjs.add(ni)
    return sorted(cnpjs)


# --------------------------------------------------------------------------- Receita

def _dav(method: str, caminho: str = "", headers: dict | None = None) -> bytes:
    token = base64.b64encode(f"{RECEITA_SHARE}:".encode()).decode()
    req = urllib.request.Request(f"{RECEITA_DAV}/{caminho}", method=method, headers={
        "Authorization": f"Basic {token}", "User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def mes_receita() -> str:
    """A pasta AAAA-MM mais recente do compartilhamento da Receita."""
    corpo = _dav("PROPFIND", headers={"Depth": "1"}).decode("utf-8", "replace")
    meses = re.findall(r"/webdav/(\d{4}-\d{2})/", corpo)
    if not meses:
        raise RuntimeError("Nenhuma pasta AAAA-MM no compartilhamento da Receita")
    return max(meses)


def filtrar_receita(pasta: Path, parte: int, cnpjs: Iterable[str]) -> dict:
    """Empresas, estabelecimentos e sócios de uma parte (0–9) dos arquivos da Receita."""
    completos = set(cnpjs)
    basicos = {c[:8] for c in completos}
    empresas: dict[str, dict] = {}
    estab: dict[str, dict] = {}
    socios: dict[str, list] = {}

    arq = pasta / f"Empresas{parte}.zip"
    if arq.exists():
        for c in linhas_csv_zip(arq, basicos):
            if len(c) < 6:
                continue
            empresas[c[0]] = {"nome": c[1].strip(), "natureza": c[2], "capital": numero_br(c[4]), "porte": c[5]}
    arq = pasta / f"Estabelecimentos{parte}.zip"
    if arq.exists():
        for c in linhas_csv_zip(arq, basicos):
            if len(c) < 21:
                continue
            cnpj = c[0] + c[1] + c[2]
            item = {"situacao": c[5], "dataSituacao": data_iso(c[6]), "abertura": data_iso(c[10]), "uf": c[19]}
            if cnpj in completos:
                estab[cnpj] = item
            if c[1] == "0001":
                estab[c[0]] = item  # a matriz, pela raiz de 8 dígitos: dá a idade da empresa
    arq = pasta / f"Socios{parte}.zip"
    if arq.exists():
        for c in linhas_csv_zip(arq, basicos):
            if len(c) < 6:
                continue
            socios.setdefault(c[0], []).append({"tipo": TIPO_SOCIO.get(c[1], c[1]), "nome": c[2].strip(),
                                                "cpf": cpf_meio(c[3]) if c[1] == "2" else None,
                                                "qualificacao": c[4], "entrada": data_iso(c[5])})
    return {"empresas": empresas, "estabelecimentos": estab, "socios": socios}


def tabela_codigos(path: Path) -> dict[str, str]:
    """Qualificacoes.zip / Naturezas.zip: código -> descrição."""
    if not path.exists():
        return {}
    return {c[0]: c[1].strip() for c in linhas_csv_zip(path) if len(c) >= 2}


# --------------------------------------------------------------------------- CEIS e CNEP

def ler_sancoes(linhas: Iterable[dict], cnpjs: set[str]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for l in linhas:
        cnpj = so_digitos(l.get("CPF OU CNPJ DO SANCIONADO"))
        if cnpj not in cnpjs:
            continue
        item = {
            "cadastro": (l.get("CADASTRO") or "").strip(),
            "categoria": (l.get("CATEGORIA DA SANÇÃO") or "").strip(),
            "inicio": data_iso(l.get("DATA INÍCIO SANÇÃO")),
            "fim": data_iso(l.get("DATA FINAL SANÇÃO")),
            "orgao": (l.get("ÓRGÃO SANCIONADOR") or "").strip(),
            "uf": (l.get("UF ÓRGÃO SANCIONADOR") or "").strip() or None,
            "abrangencia": (l.get("ABRAGÊNCIA DA SANÇÃO") or l.get("ABRANGÊNCIA DA SANÇÃO") or "").strip() or None,
            "processo": (l.get("NÚMERO DO PROCESSO") or "").strip() or None,
        }
        if item not in out.setdefault(cnpj, []):
            out[cnpj].append(item)
    return out


def ler_sancoes_zips(arquivos: dict[str, Path], cnpjs: set[str]) -> dict:
    """CEIS e CNEP já baixados (o workflow baixa com curl o último dia publicado)."""
    resultado: dict = {"fonte": {}, "sancoes": {}}
    for origem, path in arquivos.items():
        with zipfile.ZipFile(path) as zf:
            for nome in zf.namelist():
                m = re.match(r"(\d{4})(\d{2})(\d{2})_", Path(nome).name)
                if m:
                    resultado["fonte"][origem] = f"{m[1]}-{m[2]}-{m[3]}"
                with zf.open(nome) as h:
                    leitor = csv.DictReader(io.TextIOWrapper(h, encoding="latin-1"), delimiter=";")
                    for cnpj, itens in ler_sancoes(leitor, cnpjs).items():
                        resultado["sancoes"].setdefault(cnpj, []).extend(itens)
    return resultado


def sancao_na_data(sancoes: list[dict], dia: str | None) -> list[dict]:
    """Sanções em vigor numa data (início <= dia <= fim; sem fim = sem prazo)."""
    if not dia:
        return []
    return [s for s in sancoes if s.get("inicio") and s["inicio"] <= dia and (not s.get("fim") or dia <= s["fim"])]


# --------------------------------------------------------------------------- TSE

def candidatos_tse(linhas: Iterable[dict], nomes: set[str], ano: int, mapa: dict[str, str]) -> Iterator[dict]:
    """Candidatos cujo nome normalizado está em `nomes` (os sócios PF dos fornecedores).

    O mesmo candidato aparece uma vez por turno: as linhas são juntadas e vale o resultado final
    (eleito em qualquer turno = eleito), não a primeira linha lida."""
    juntos: dict[tuple, dict] = {}
    for l in linhas:
        nome = normalize_name(l.get("NM_CANDIDATO") or "")
        if nome not in nomes:
            continue
        cpf = so_digitos(l.get("NR_CPF_CANDIDATO"))
        ue = (l.get("SG_UE") or "").strip()
        cargo = (l.get("DS_CARGO") or "").strip().title()
        eleito = (l.get("DS_SIT_TOT_TURNO") or "").upper() in ELEITO
        chave = (nome, cpf, cargo, ue)
        if chave in juntos:
            juntos[chave]["eleito"] = juntos[chave]["eleito"] or eleito
            continue
        juntos[chave] = {
            "nome": nome,
            "cpf": cpf if len(cpf) == 11 else None,
            "ano": ano,
            "cargo": cargo,
            "ibge": mapa.get(ue.zfill(5)) if ue.isdigit() else None,
            "municipio": (l.get("NM_UE") or "").strip().title() if ue.isdigit() else None,
            "uf": (l.get("SG_UF") or "").strip(),
            "eleito": eleito,
        }
    yield from juntos.values()


def casar_socio(socio: dict, candidatos: list[dict], ibge_contratante: str) -> list[dict]:
    """Candidaturas de alguém com o mesmo nome do sócio.

    - Com CPF no TSE (2016–2022): só vale se os 6 dígitos batem com os da Receita (cpfConfere).
    - Sem CPF no TSE (2024): vale se a mesma pessoa já casou por CPF em outro ano na mesma UF,
      ou se a candidatura foi na própria cidade que contratou. Fora disso, nome igual não basta.
    """
    meio = socio.get("cpf")
    confirmados = [c for c in candidatos if c["cpf"] and meio and c["cpf"][3:9] == meio]
    ufs_confirmadas = {c["uf"] for c in confirmados}
    saida = []
    for c in candidatos:
        if c["cpf"]:
            if c not in confirmados:
                continue
            forte = True
        elif c["uf"] in ufs_confirmadas and confirmados:
            forte = False
        elif c["ibge"] and c["ibge"] == ibge_contratante:
            forte = False
        else:
            continue
        saida.append({"ano": c["ano"], "cargo": c["cargo"], "municipio": c["municipio"], "uf": c["uf"],
                      "eleito": c["eleito"], "cpfConfere": forte, "mesmaCidade": c["ibge"] == ibge_contratante})
    saida.sort(key=lambda x: (-x["ano"], x["cargo"]))
    return saida


def carregar_tse(nomes: set[str], anos: Iterable[int] = ANOS_TSE) -> dict[str, list[dict]]:
    from .politica import carregar_mapa_tse_ibge, csvs_do_zip

    mapa = carregar_mapa_tse_ibge()
    por_nome: dict[str, list[dict]] = {}
    for ano in anos:
        conteudo = fetch_bytes(f"{TSE}/consulta_cand/consulta_cand_{ano}.zip", timeout=900)
        n = 0
        for c in candidatos_tse(csvs_do_zip(conteudo), nomes, ano, mapa):
            por_nome.setdefault(c["nome"], []).append(c)
            n += 1
        log.info("TSE %s: %s candidaturas com nome de sócio", ano, n)
        del conteudo
    return por_nome


# --------------------------------------------------------------------------- servidores (fase 4)
# Não há base nacional de servidores municipais. Piloto com a Paraíba: o TCE-PB publica a folha de
# todos os municípios com o CPF mascarado do mesmo jeito que a Receita (***.956.804-**), então o
# casamento usa nome e os 6 dígitos do meio, como no TSE.

TCE_PB = "https://download.tce.pb.gov.br/dados-abertos/dados-consolidados/servidores/servidores-{ano}.zip"


def municipios_por_nome(data_dir: Path, uf: str) -> dict[str, str]:
    indice = read_json(data_dir / "indice.json")
    cols = indice["colunas"]["municipio"]
    i_cod, i_nome, i_uf = cols.index("codigoIbge"), cols.index("nome"), cols.index("uf")
    return {normalize_name(m[i_nome]): m[i_cod] for m in indice["municipios"] if m[i_uf] == uf}


def ler_servidores_pb(linhas: Iterable[dict], chaves: set[tuple[str, str]], municipios: dict[str, str]) -> dict:
    """(nome normalizado, 6 dígitos do CPF) -> vínculos com a prefeitura ou câmara, por órgão e cargo."""
    out: dict[tuple[str, str], dict[tuple, dict]] = {}
    for l in linhas:
        meio = cpf_meio(l.get("cpf_cnpj"))
        if not meio:
            continue
        chave = (normalize_name(l.get("nome_servidor") or ""), meio)
        if chave not in chaves:
            continue
        vinculo = (l.get("tipo_cargo") or "").strip()
        if re.search(r"inativ|pension", vinculo, re.I):
            continue  # aposentado ou pensionista não trabalha no órgão
        ibge = municipios.get(normalize_name(l.get("nome_municipio") or ""))
        orgao = (l.get("descricao_unidade_gestora") or "").strip()
        cargo = re.sub(r"^\d+\s*-\s*", "", (l.get("descricao_cargo") or "").strip()).capitalize()
        mes = (l.get("ano_mes") or "").strip()
        k = (ibge, orgao, cargo)
        v = out.setdefault(chave, {}).setdefault(k, {
            "ibge": ibge, "municipio": (l.get("nome_municipio") or "").strip(), "uf": "PB", "orgao": orgao,
            "cargo": cargo, "vinculo": vinculo, "de": mes, "ate": mes})
        if mes and (not v["de"] or mes < v["de"]):
            v["de"] = mes
        if mes and mes > v["ate"]:
            v["ate"] = mes
    return {f"{n}|{c}": list(vs.values()) for (n, c), vs in out.items()}


def carregar_servidores_pb(data_dir: Path, chaves: set[tuple[str, str]], anos: Iterable[int]) -> dict:
    municipios = municipios_por_nome(data_dir, "PB")
    total: dict[str, list] = {}
    for ano in anos:
        try:
            conteudo = fetch_bytes(TCE_PB.format(ano=ano), timeout=900, retries=3)
        except RuntimeError as erro:
            log.warning("TCE-PB %s: %s", ano, erro)
            continue
        with zipfile.ZipFile(io.BytesIO(conteudo)) as zf:
            for nome in zf.namelist():
                with zf.open(nome) as h:
                    leitor = csv.DictReader(io.TextIOWrapper(h, encoding="utf-8-sig", errors="replace"), delimiter=";")
                    for k, vs in ler_servidores_pb(leitor, chaves, municipios).items():
                        total.setdefault(k, []).extend(vs)
        log.info("TCE-PB %s: %s sócios com vínculo", ano, len(total))
    # Mesmo vínculo em dois anos: junta o período.
    for k, vs in total.items():
        junto: dict[tuple, dict] = {}
        for v in vs:
            c = (v["ibge"], v["orgao"], v["cargo"])
            if c in junto:
                junto[c]["de"] = min(junto[c]["de"], v["de"])
                junto[c]["ate"] = max(junto[c]["ate"], v["ate"])
            else:
                junto[c] = dict(v)
        total[k] = sorted(junto.values(), key=lambda v: v["ate"], reverse=True)
    return total


def vinculos_do_socio(socio: dict, servidores: dict, ibge_contratante: str) -> list[dict]:
    if not socio.get("cpf"):
        return []
    vs = servidores.get(f"{normalize_name(socio['nome'])}|{socio['cpf']}", [])
    return [{**{k: v[k] for k in ("municipio", "uf", "orgao", "cargo", "vinculo", "de", "ate")},
             "mesmaCidade": v["ibge"] == ibge_contratante} for v in vs]


# --------------------------------------------------------------------------- publicação

def juntar_partes(arquivos: Iterable[Path]) -> dict:
    total = {"empresas": {}, "estabelecimentos": {}, "socios": {}}
    for f in arquivos:
        parte = read_json(f)
        for k in total:
            for chave, valor in parte.get(k, {}).items():
                if k == "socios":
                    total[k].setdefault(chave, []).extend(valor)
                else:
                    total[k][chave] = valor
    return total


def ficha(cnpj: str, receita: dict, sancoes: dict, tse: dict, ibge: str, qualif: dict, naturezas: dict,
          servidores: dict | None = None) -> dict | None:
    basico = cnpj[:8]
    emp = receita["empresas"].get(basico)
    est = receita["estabelecimentos"].get(cnpj) or receita["estabelecimentos"].get(basico)
    matriz = receita["estabelecimentos"].get(basico) or est
    if not emp and not est and cnpj not in sancoes:
        return None
    socios_out = []
    lista = receita["socios"].get(basico, [])
    for i, s in enumerate(lista):
        item = {"nome": s["nome"], "tipo": s["tipo"],
                "qualificacao": qualif.get(s["qualificacao"], s["qualificacao"]), "entrada": s["entrada"]}
        if s["tipo"] == "PF":
            cands = casar_socio(s, tse.get(normalize_name(s["nome"]), []), ibge)
            if cands:
                item["candidaturas"] = cands
            vinc = vinculos_do_socio(s, servidores or {}, ibge)
            if vinc:
                item["servidor"] = vinc
        # Depois dos MAX_SOCIOS primeiros, só entra quem tem candidatura ou vínculo.
        if i < MAX_SOCIOS or "candidaturas" in item or "servidor" in item:
            socios_out.append(item)
    out = {
        "nome": (emp or {}).get("nome"),
        # Idade da empresa = abertura da matriz (uma filial nova de empresa antiga não é empresa nova).
        "abertura": (matriz or {}).get("abertura"),
        "situacao": SITUACAO.get((est or {}).get("situacao") or "", None),
        "dataSituacao": (est or {}).get("dataSituacao"),
        "capital": (emp or {}).get("capital"),
        "porte": PORTE.get((emp or {}).get("porte") or ""),
        "natureza": naturezas.get((emp or {}).get("natureza") or "", None),
        "socios": socios_out,
        "maisSocios": max(0, len(lista) - MAX_SOCIOS),
        "sancoes": sancoes.get(cnpj, []),
    }
    return out


def sinais_do_contrato(contrato: dict, f: dict | None) -> list[str]:
    """Sinais de um contrato a partir da ficha do fornecedor (mesma regra da tela)."""
    if not f:
        return []
    sinais = []
    dia = contrato.get("data")
    if sancao_na_data(f.get("sancoes") or [], dia):
        sinais.append("sancao")
    if dia and f.get("abertura"):
        try:
            dias = (date.fromisoformat(dia[:10]) - date.fromisoformat(f["abertura"])).days
        except ValueError:
            dias = None
        if dias is not None and 0 <= dias <= DIAS_EMPRESA_NOVA:
            sinais.append("empresaNova")
    cap = f.get("capital")
    if cap and cap > 0 and (contrato.get("valor") or 0) > VEZES_CAPITAL * cap:
        sinais.append("capital")
    if any(s.get("candidaturas") for s in f.get("socios") or []):
        sinais.append("socioCandidato")
    if any(v.get("mesmaCidade") for s in f.get("socios") or [] for v in s.get("servidor") or []):
        sinais.append("socioServidor")
    return sinais


def publicar(data_dir: Path, receita: dict, sancoes: dict, tse: dict, out_dir: Path, fonte: dict,
             qualif: dict, naturezas: dict, servidores: dict | None = None) -> dict:
    stats = {"municipios": 0, "fichas": 0, "sancao": 0, "empresaNova": 0, "capital": 0, "socioCandidato": 0,
             "socioServidor": 0}
    for f in sorted((data_dir / "municipios").glob("*.json")):
        ibge = f.stem
        cp = read_json(f).get("contratosPncp") or {}
        if not cp:
            continue
        nis = {so_digitos(x.get("ni")) for k in ("fornecedores", "maiores") for x in cp.get(k) or []}
        fichas = {}
        for ni in sorted(n for n in nis if len(n) == 14):
            fi = ficha(ni, receita, sancoes, tse, ibge, qualif, naturezas, servidores)
            if fi:
                fichas[ni] = fi
        contratos = []
        for c in cp.get("maiores") or []:
            ni = so_digitos(c.get("ni"))
            s = sinais_do_contrato(c, fichas.get(ni))
            contratos.append({"pncp": c.get("pncp"), "valor": c.get("valor"), "ni": ni or None, "sinais": s})
            for k in s:
                stats[k] += 1
        write_json(out_dir / "municipios" / f"{ibge}.json",
                   {"ano": cp.get("ano"), "fonte": fonte, "fornecedores": fichas, "contratos": contratos})
        stats["municipios"] += 1
        stats["fichas"] += len(fichas)
    return stats


def amostra_casamentos(out_dir: Path, limite: int = 40) -> list[str]:
    """Linhas para conferência manual no log (nome do sócio, empresa, candidatura)."""
    linhas = []
    for f in sorted((out_dir / "municipios").glob("*.json")):
        for ni, fi in read_json(f)["fornecedores"].items():
            for s in fi.get("socios") or []:
                for c in s.get("candidaturas") or []:
                    linhas.append(f"{f.stem} {fi.get('nome')} | {s['nome']} | {c['ano']} {c['cargo']} "
                                  f"{c.get('municipio') or c['uf']} eleito={c['eleito']} cpf={c['cpfConfere']}")
                for v in s.get("servidor") or []:
                    linhas.append(f"{f.stem} {fi.get('nome')} | {s['nome']} | SERVIDOR {v['municipio']} "
                                  f"{v['orgao']} {v['cargo']} {v['vinculo']} {v['de']}-{v['ate']} mesma={v['mesmaCidade']}")
    return linhas[:: max(1, len(linhas) // limite)][:limite] + [f"total: {len(linhas)}"]


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    parser = argparse.ArgumentParser(prog="observa_etl.fornecedores")
    sub = parser.add_subparsers(dest="etapa", required=True)
    sub.add_parser("mes")
    p = sub.add_parser("cnpjs")
    p.add_argument("--data-dir", required=True)
    p.add_argument("--out", required=True)
    p = sub.add_parser("receita")
    p.add_argument("--parte", type=int, required=True)
    p.add_argument("--pasta", required=True)
    p.add_argument("--cnpjs", required=True)
    p.add_argument("--out", required=True)
    p = sub.add_parser("sancoes")
    p.add_argument("--cnpjs", required=True)
    p.add_argument("--ceis", required=True)
    p.add_argument("--cnep", required=True)
    p.add_argument("--out", required=True)
    p = sub.add_parser("publicar")
    p.add_argument("--data-dir", required=True)
    p.add_argument("--receita", nargs="+", required=True)
    p.add_argument("--sancoes", required=True)
    p.add_argument("--tabelas", required=True, help="Pasta com Qualificacoes.zip e Naturezas.zip")
    p.add_argument("--mes", required=True)
    p.add_argument("--out-dir", required=True)
    args = parser.parse_args(argv)

    if args.etapa == "mes":
        print(mes_receita())
    elif args.etapa == "cnpjs":
        lista = cnpjs_publicados(Path(args.data_dir))
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text("\n".join(lista) + "\n", encoding="utf-8")
        log.info("%s CNPJs", len(lista))
    elif args.etapa == "receita":
        cnpjs = Path(args.cnpjs).read_text(encoding="utf-8").split()
        dados = filtrar_receita(Path(args.pasta), args.parte, cnpjs)
        log.info("parte %s: %s empresas, %s estabelecimentos, %s com sócios", args.parte,
                 len(dados["empresas"]), len(dados["estabelecimentos"]), len(dados["socios"]))
        write_json(Path(args.out), dados)
    elif args.etapa == "sancoes":
        cnpjs = set(Path(args.cnpjs).read_text(encoding="utf-8").split())
        dados = ler_sancoes_zips({"CEIS": Path(args.ceis), "CNEP": Path(args.cnep)}, cnpjs)
        log.info("%s fornecedores com sanção registrada (%s)", len(dados["sancoes"]), dados["fonte"])
        write_json(Path(args.out), dados)
    elif args.etapa == "publicar":
        receita = juntar_partes(Path(p) for p in args.receita if Path(p).exists())
        sanc = read_json(Path(args.sancoes))
        nomes = {normalize_name(s["nome"]) for lista in receita["socios"].values() for s in lista if s["tipo"] == "PF"}
        log.info("%s empresas, %s sócios PF distintos", len(receita["empresas"]), len(nomes))
        tse = carregar_tse(nomes)
        chaves = {(normalize_name(s["nome"]), s["cpf"]) for lista in receita["socios"].values() for s in lista
                  if s["tipo"] == "PF" and s.get("cpf")}
        ano_atual = datetime.now(timezone.utc).year
        servidores = carregar_servidores_pb(Path(args.data_dir), chaves, range(ano_atual - 1, ano_atual + 1))
        tab = Path(args.tabelas)
        fonte = {"receita": args.mes, **{k.lower(): v for k, v in sanc["fonte"].items()},
                 "tse": list(ANOS_TSE), "servidores": ["PB"], "geradoEm": datetime.now(timezone.utc).date().isoformat()}
        stats = publicar(Path(args.data_dir), receita, sanc["sancoes"], tse, Path(args.out_dir), fonte,
                         tabela_codigos(tab / "Qualificacoes.zip"), tabela_codigos(tab / "Naturezas.zip"),
                         servidores)
        log.info("publicado: %s", stats)
        for linha in amostra_casamentos(Path(args.out_dir)):
            print("AMOSTRA", linha)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
