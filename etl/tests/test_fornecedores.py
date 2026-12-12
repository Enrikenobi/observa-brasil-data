import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from observa_etl import fornecedores as fo


def zip_csv(path: Path, linhas: list[str]) -> None:
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr("K3241.CSV", ("\n".join(linhas) + "\n").encode("latin-1"))


class UtilTest(unittest.TestCase):
    def test_datas_e_numeros(self):
        self.assertEqual(fo.data_iso("20240131"), "2024-01-31")
        self.assertEqual(fo.data_iso("31/01/2024"), "2024-01-31")
        self.assertIsNone(fo.data_iso("00000000"))
        self.assertIsNone(fo.data_iso(""))
        self.assertEqual(fo.numero_br("120000000000,00"), 120000000000.0)

    def test_cpf(self):
        self.assertEqual(fo.cpf_meio("***249529**"), "249529")
        self.assertEqual(fo.cpf_meio("46524952911"), "249529")
        self.assertIsNone(fo.cpf_meio("-4"))
        self.assertIsNone(fo.cpf_meio("***000000**".replace("0", "")))


class ReceitaTest(unittest.TestCase):
    def test_filtra_so_cnpjs_da_lista_e_guarda_matriz(self):
        with tempfile.TemporaryDirectory() as d:
            pasta = Path(d)
            zip_csv(pasta / "Empresas3.zip", [
                '"11111111";"ALFA LTDA";"2062";"49";"10000,00";"01";""',
                '"22222222";"BETA SA";"2054";"10";"1000000,00";"05";""',
            ])
            zip_csv(pasta / "Estabelecimentos3.zip", [
                '"11111111";"0001";"10";"1";"";"02";"20200101";"00";"";"";"20250110";"4120400";"";"RUA";"X";"1";"";"B";"1";"AM";"0255";"";"";"";"";"";"";"";"";""',
                '"11111111";"0002";"90";"2";"";"08";"20260101";"01";"";"";"20251001";"4120400";"";"RUA";"X";"1";"";"B";"1";"AM";"0255";"";"";"";"";"";"";"";"";""',
                '"33333333";"0001";"10";"1";"";"02";"20200101";"00";"";"";"20000101";"4120400";"";"RUA";"X";"1";"";"B";"1";"SP";"7107";"";"";"";"";"";"";"";"";""',
            ])
            zip_csv(pasta / "Socios3.zip", [
                '"11111111";"2";"JOSE DA SILVA";"***249529**";"49";"20250110";"";"***000000**";"";"00";"5"',
                '"11111111";"1";"HOLDING X LTDA";"44444444000100";"22";"20250110";"";"***000000**";"";"00";"0"',
                '"33333333";"2";"OUTRA PESSOA";"***111111**";"49";"20000101";"";"***000000**";"";"00";"5"',
            ])
            dados = fo.filtrar_receita(pasta, 3, ["11111111000290"])
        self.assertEqual(set(dados["empresas"]), {"11111111"})
        self.assertEqual(dados["empresas"]["11111111"]["capital"], 10000.0)
        self.assertEqual(set(dados["estabelecimentos"]), {"11111111", "11111111000290"})
        self.assertEqual(dados["estabelecimentos"]["11111111000290"]["situacao"], "08")
        self.assertEqual(dados["socios"]["11111111"][0]["cpf"], "249529")
        self.assertIsNone(dados["socios"]["11111111"][1]["cpf"])


class SancoesTest(unittest.TestCase):
    def test_sancao_na_data(self):
        s = [{"inicio": "2024-01-01", "fim": "2025-01-01"}, {"inicio": "2026-01-01", "fim": None}]
        self.assertEqual(len(fo.sancao_na_data(s, "2024-06-01")), 1)
        self.assertEqual(len(fo.sancao_na_data(s, "2025-06-01")), 0)
        self.assertEqual(len(fo.sancao_na_data(s, "2027-06-01")), 1)
        self.assertEqual(fo.sancao_na_data(s, None), [])

    def test_ler_sancoes_filtra_cnpj(self):
        linhas = [
            {"CADASTRO": "CEIS", "CPF OU CNPJ DO SANCIONADO": "11111111000190", "CATEGORIA DA SANÇÃO": "Inidoneidade",
             "DATA INÍCIO SANÇÃO": "01/02/2024", "DATA FINAL SANÇÃO": "", "ÓRGÃO SANCIONADOR": "Prefeitura X"},
            {"CADASTRO": "CEIS", "CPF OU CNPJ DO SANCIONADO": "99999999000190"},
        ]
        out = fo.ler_sancoes(linhas, {"11111111000190"})
        self.assertEqual(list(out), ["11111111000190"])
        self.assertEqual(out["11111111000190"][0]["inicio"], "2024-02-01")
        self.assertIsNone(out["11111111000190"][0]["fim"])


class TseTest(unittest.TestCase):
    def cand(self, **kw):
        base = {"nome": "jose da silva", "cpf": None, "ano": 2024, "cargo": "Vereador", "ibge": "1302504",
                "municipio": "Manacapuru", "uf": "AM", "eleito": True}
        return {**base, **kw}

    def test_cpf_confere_vale_em_qualquer_lugar(self):
        c = self.cand(cpf="12324952900", ano=2020, ibge="1300000", municipio="Outra")
        out = fo.casar_socio({"cpf": "249529"}, [c], "1302504")
        self.assertTrue(out[0]["cpfConfere"])

    def test_cpf_diferente_descarta(self):
        c = self.cand(cpf="12399999900", ano=2020)
        self.assertEqual(fo.casar_socio({"cpf": "249529"}, [c], "1302504"), [])

    def test_sem_cpf_so_na_mesma_cidade(self):
        aqui = self.cand()
        longe = self.cand(ibge="3550308", municipio="São Paulo", uf="SP")
        out = fo.casar_socio({"cpf": "249529"}, [aqui, longe], "1302504")
        self.assertEqual(len(out), 1)
        self.assertFalse(out[0]["cpfConfere"])
        self.assertTrue(out[0]["mesmaCidade"])

    def test_sem_cpf_liga_a_pessoa_confirmada_na_mesma_uf(self):
        antes = self.cand(cpf="12324952900", ano=2020, ibge="1300100", municipio="Outra")
        depois = self.cand(ibge="1300100", municipio="Outra")
        out = fo.casar_socio({"cpf": "249529"}, [antes, depois], "1302504")
        self.assertEqual([o["ano"] for o in out], [2024, 2020])

    def test_segundo_turno_vale_o_resultado_final(self):
        base = {"NM_CANDIDATO": "JOSE DA SILVA", "NR_CPF_CANDIDATO": "-4", "SG_UE": "02550", "SG_UF": "AM",
                "DS_CARGO": "PREFEITO"}
        linhas = [{**base, "DS_SIT_TOT_TURNO": "2º TURNO"}, {**base, "DS_SIT_TOT_TURNO": "ELEITO"}]
        out = list(fo.candidatos_tse(linhas, {"jose da silva"}, 2024, {"02550": "1302504"}))
        self.assertEqual(len(out), 1)
        self.assertTrue(out[0]["eleito"])

    def test_candidatos_tse_filtra_nomes(self):
        linhas = [
            {"NM_CANDIDATO": "JOSÉ DA SILVA", "NR_CPF_CANDIDATO": "-4", "SG_UE": "02550", "NM_UE": "MANACAPURU",
             "SG_UF": "AM", "DS_CARGO": "VEREADOR", "DS_SIT_TOT_TURNO": "ELEITO POR QP"},
            {"NM_CANDIDATO": "MARIA", "NR_CPF_CANDIDATO": "-4", "SG_UE": "02550", "SG_UF": "AM", "DS_CARGO": "VEREADOR"},
        ]
        out = list(fo.candidatos_tse(linhas, {"jose da silva"}, 2024, {"02550": "1302504"}))
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["ibge"], "1302504")
        self.assertTrue(out[0]["eleito"])
        self.assertIsNone(out[0]["cpf"])


class PublicarTest(unittest.TestCase):
    def test_sinais_do_contrato(self):
        ficha = {"abertura": "2025-01-10", "capital": 10000.0, "socios": [], "sancoes": [
            {"inicio": "2025-01-01", "fim": None}]}
        s = fo.sinais_do_contrato({"data": "2025-03-01", "valor": 200000}, ficha)
        self.assertEqual(s, ["sancao", "empresaNova", "capital"])
        self.assertEqual(fo.sinais_do_contrato({"data": "2026-03-01", "valor": 50000},
                                               {**ficha, "sancoes": []}), [])
        self.assertEqual(fo.sinais_do_contrato({"data": "2025-03-01", "valor": 1}, None), [])

    def test_publicar_grava_por_municipio(self):
        with tempfile.TemporaryDirectory() as d:
            data = Path(d) / "v2"
            (data / "municipios").mkdir(parents=True)
            (data / "municipios" / "1302504.json").write_text(json.dumps({"contratosPncp": {
                "ano": 2025,
                "fornecedores": [{"ni": "11111111000190", "valor": 300000}],
                "maiores": [{"ni": "11111111000190", "pncp": "x-1-000001/2025", "valor": 300000, "data": "2025-03-01"}],
            }}), encoding="utf-8")
            receita = {"empresas": {"11111111": {"nome": "ALFA", "natureza": "2062", "capital": 10000.0, "porte": "01"}},
                       "estabelecimentos": {"11111111": {"situacao": "02", "abertura": "2025-01-10", "uf": "AM"}},
                       "socios": {"11111111": [{"tipo": "PF", "nome": "JOSE DA SILVA", "cpf": "249529",
                                                "qualificacao": "49", "entrada": "2025-01-10"}]}}
            tse = {"jose da silva": [{"nome": "jose da silva", "cpf": None, "ano": 2024, "cargo": "Vereador",
                                      "ibge": "1302504", "municipio": "Manacapuru", "uf": "AM", "eleito": True}]}
            out = Path(d) / "out"
            stats = fo.publicar(data, receita, {}, tse, out, {"receita": "2026-11"},
                                {"49": "Sócio-Administrador"}, {"2062": "Sociedade Empresária Limitada"})
            arq = json.loads((out / "municipios" / "1302504.json").read_text(encoding="utf-8"))
        self.assertEqual(stats["municipios"], 1)
        f = arq["fornecedores"]["11111111000190"]
        self.assertEqual(f["situacao"], "ativa")
        self.assertEqual(f["porte"], "micro empresa")
        self.assertEqual(f["socios"][0]["qualificacao"], "Sócio-Administrador")
        self.assertNotIn("cpf", f["socios"][0])
        self.assertEqual(arq["contratos"][0]["sinais"], ["empresaNova", "capital", "socioCandidato"])


if __name__ == "__main__":
    unittest.main()


class ServidoresTest(unittest.TestCase):
    def test_casa_nome_e_cpf_e_junta_periodo(self):
        linhas = [
            {"nome_municipio": "Agua Branca", "descricao_unidade_gestora": "Prefeitura de Água Branca",
             "cpf_cnpj": "***.249.529-**", "nome_servidor": "JOSÉ DA SILVA", "tipo_cargo": "Comissionados",
             "descricao_cargo": "00000014 - SECRETARIO DE OBRAS", "ano_mes": "202502"},
            {"nome_municipio": "Agua Branca", "descricao_unidade_gestora": "Prefeitura de Água Branca",
             "cpf_cnpj": "***.249.529-**", "nome_servidor": "JOSE DA SILVA", "tipo_cargo": "Comissionados",
             "descricao_cargo": "00000014 - SECRETARIO DE OBRAS", "ano_mes": "202507"},
            {"nome_municipio": "Agua Branca", "cpf_cnpj": "***.111.111-**", "nome_servidor": "JOSE DA SILVA"},
            {"nome_municipio": "Agua Branca", "cpf_cnpj": "***.249.529-**", "nome_servidor": "JOSE DA SILVA",
             "tipo_cargo": "Inativos/Pensionistas", "descricao_cargo": "APOSENTADORIA", "ano_mes": "202501"},
        ]
        out = fo.ler_servidores_pb(linhas, {("jose da silva", "249529")}, {"agua branca": "2500106"})
        v = out["jose da silva|249529"]
        self.assertEqual(len(v), 1)
        self.assertEqual((v[0]["de"], v[0]["ate"], v[0]["cargo"]), ("202502", "202507", "Secretario de obras"))
        socio = {"nome": "José da Silva", "cpf": "249529"}
        self.assertTrue(fo.vinculos_do_socio(socio, out, "2500106")[0]["mesmaCidade"])
        self.assertEqual(fo.vinculos_do_socio({"nome": "José da Silva", "cpf": None}, out, "2500106"), [])
