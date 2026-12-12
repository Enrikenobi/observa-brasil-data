import csv
import io
import tempfile
import unittest
import zipfile
from pathlib import Path

from observa_etl import emendas

CAB = ["Código da Emenda", "Código do Autor da Emenda", "Nome do Autor da Emenda", "Número da emenda",
       "Tipo de Emenda", "Ano/Mês", "Código do Favorecido", "Favorecido", "Natureza Jurídica",
       "Tipo Favorecido", "UF Favorecido", "Município Favorecido", "Valor Recebido"]
IND = "Emenda Individual - Transferências com Finalidade Definida"
PIX = "Emenda Individual - Transferências Especiais"


def linha(autor_cod, autor, tipo, mes, natureza, uf, cidade, valor):
    return dict(zip(CAB, ["1", autor_cod, autor, "0001", tipo, mes, "123", "FAV", natureza, "Pessoa Jurídica", uf, cidade, valor]))


MAPA = emendas.MapaMunicipios([("1200138", "Bujari", "AC"), ("3515004", "Embu das Artes", "SP"), ("2400208", "Assú", "RN")])


class EmendasTest(unittest.TestCase):
    def test_nome_bonito(self):
        self.assertEqual(emendas.nome_bonito("BANCADA DE RONDONIA"), "Bancada de Rondônia")
        self.assertEqual(emendas.nome_bonito("TADEU VENERI"), "Tadeu Veneri")
        self.assertEqual(emendas.nome_bonito("MARIA DO ROSARIO"), "Maria do Rosario")
        self.assertEqual(emendas.nome_bonito("COM. DA SAUDE"), "Comissão da Saude")
        self.assertEqual(emendas.nome_bonito("COM. DESENV. URBANO"), "Comissão de Desenv. Urbano")

    def test_casa_municipio_com_apelido_e_aproximacao(self):
        self.assertEqual(MAPA.codigo("SP", "EMBU"), "3515004")
        self.assertEqual(MAPA.codigo("RN", "AÇU"), "2400208")
        self.assertEqual(MAPA.codigo("AC", "BUJARÍ"), "1200138")
        self.assertIsNone(MAPA.codigo("AC", "RIO BRANCO"))

    def test_agrega_so_administracao_municipal(self):
        linhas = [
            linha("4482", "TADEU VENERI", IND, "202511", "Fundo Público da Administração Direta Municipal", "AC", "BUJARI", "1.000,00"),
            linha("4482", "TADEU VENERI", PIX, "202503", "Município", "AC", "BUJARI", "500,00"),
            linha("4482", "TADEU VENERI", IND, "202503", "Associação Privada", "AC", "BUJARI", "900,00"),
            linha("9001", "BANCADA DO ACRE", "Emenda de Bancada", "202504", "Município", "AC", "BUJARI", "300,00"),
            linha("S/I", "RELATOR GERAL", "Emenda de Relator", "202104", "Município", "AC", "BUJARI", "200,00"),
            linha("S/I", "Sem informação", IND, "201601", "Município", "SP", "EMBU", "50,00"),
            linha("4482", "TADEU VENERI", IND, "201001", "Município", "AC", "BUJARI", "10,00"),
        ]
        ag = emendas.agregar(linhas, MAPA)
        self.assertEqual(ag["valores"][(2025, "1200138", "4482")], [1500.0, 500.0])
        self.assertEqual(ag["fora"], 900.0)
        self.assertEqual(ag["autores"]["9001"], ("Bancada do Acre", "bancada"))
        self.assertEqual(ag["autores"]["relator-geral"][1], "relator")
        self.assertEqual(ag["autores"]["sem-autor"][1], "sem_autor")
        self.assertNotIn((2010, "1200138", "4482"), ag["valores"])

        resumo, municipios, autores = emendas.montar(ag, hoje="2026-12-11")
        self.assertEqual(resumo["anos"], [2016, 2021, 2025])
        self.assertEqual(resumo["totais"]["2025"], {"total": 1800.0, "pix": 500.0, "parlamentar": 1500.0, "bancada": 300.0, "municipios": 1})
        self.assertEqual(resumo["ranking"]["2025"]["parlamentar"], [["4482", "Tadeu Veneri", 1500.0, 500.0, 1]])
        self.assertNotIn("parlamentar", resumo["ranking"]["2021"])
        self.assertEqual(resumo["totais"]["todos"]["total"], 2050.0)
        cidade = municipios["1200138"]["anos"][0]
        self.assertEqual(cidade["ano"], 2025)
        self.assertEqual(cidade["autores"][0], ["4482", "Tadeu Veneri", "parlamentar", 1500.0, 500.0])
        self.assertEqual(autores["4482"]["anos"][0]["municipios"], [["1200138", 1500.0, 500.0]])

    def test_le_csv_latin1_do_zip(self):
        buf = io.StringIO()
        w = csv.writer(buf, delimiter=";", quoting=csv.QUOTE_ALL)
        w.writerow(CAB)
        w.writerow(["1", "1", "JOSÉ", "1", IND, "202501", "1", "F", "Município", "PJ", "AC", "BUJARI", "1,00"])
        z = io.BytesIO()
        with zipfile.ZipFile(z, "w") as zf:
            zf.writestr(emendas.ARQUIVO, buf.getvalue().encode("latin-1"))
        rows = list(emendas.linhas_do_zip(z.getvalue()))
        self.assertEqual(rows[0]["Nome do Autor da Emenda"], "JOSÉ")


if __name__ == "__main__":
    unittest.main()
