import unittest

from observa_etl import ibge, siconfi, tesouro
from observa_etl.build import consolidar_serie_anual
from observa_etl.text import normalize_name


def rec(coluna, cod, valor, conta=""):
    return {"coluna": coluna, "cod_conta": cod, "conta": conta, "valor": valor}


class ReceitasTest(unittest.TestCase):
    def test_receita_liquida_por_origem(self):
        rows = [
            rec("Receitas Brutas Realizadas", "ReceitasExcetoIntraOrcamentarias", 1000.0),
            rec("Deduções - FUNDEB", "ReceitasExcetoIntraOrcamentarias", 100.0),
            rec("Receitas Brutas Realizadas", "RO1.7.1.1.51.0.0", 400.0),
            rec("Deduções - FUNDEB", "RO1.7.1.1.51.0.0", 80.0),
            rec("Receitas Brutas Realizadas", "RO1.1.1.2.50.0.0", 50.0),
            rec("Receitas Brutas Realizadas", "RO1.1.0.0.00.0.0", 120.0),
            rec("Outras Deduções da Receita", "RO1.1.0.0.00.0.0", 20.0),
        ]
        out = siconfi.summarize_receitas(rows)
        self.assertEqual(out["total"], 900.0)
        self.assertEqual(out["origens"]["FPM"], 320.0)
        self.assertEqual(out["origens"]["IPTU"], 50.0)
        self.assertEqual(out["receitaPropria"], 100.0)
        self.assertAlmostEqual(sum(out["origens"].values()), 900.0)

    def test_sem_total_retorna_none(self):
        self.assertIsNone(siconfi.summarize_receitas([rec("Receitas Brutas Realizadas", "RO1.0.0.0.00.0.0", 1.0)]))


class DespesasTest(unittest.TestCase):
    def test_funcoes_e_outras(self):
        def d(conta, valor, coluna="Despesas Empenhadas"):
            return {"coluna": coluna, "cod_conta": "TotalDespesas", "conta": conta, "valor": valor}

        rows = [
            d("Despesas Exceto Intraorçamentárias", 1000.0),
            d("10 - Saúde", 300.0),
            d("10.301 - Atenção Básica", 200.0),
            d("12 - Educação", 250.0),
            d("15 - Urbanismo", 100.0),
            d("17 - Saneamento", 50.0),
            d("FU10 - Demais Subfunções", 10.0),
            d("10 - Saúde", 999.0, coluna="Despesas Liquidadas"),
        ]
        out = siconfi.summarize_despesas(rows)
        self.assertEqual(out["total"], 1000.0)
        self.assertEqual(out["funcoes"]["Saúde"], 300.0)
        self.assertEqual(out["funcoes"]["Infraestrutura"], 150.0)
        self.assertEqual(out["funcoes"]["Outras"], 300.0)


class PontualidadeTest(unittest.TestCase):
    def item(self, entregavel, periodo, data, periodicidade="B", status="HO"):
        return {"instituicao": "Prefeitura Municipal de X", "entregavel": entregavel, "periodo": periodo,
                "periodicidade": periodicidade, "data_status": data, "status_relatorio": status}

    def test_score(self):
        items = [self.item("Relatório Resumido de Execução Orçamentária", p, "2025-01-01T00:00:00Z") for p in range(1, 7)]
        items += [self.item("Relatório de Gestão Fiscal", p, "2025-01-01T00:00:00Z", "Q") for p in range(1, 4)]
        items += [self.item("Balanço Anual (DCA)", 1, "2026-05-15T00:00:00Z", "A")]  # atrasada
        items += [self.item("MSC Agregada", m, "2025-01-01T00:00:00Z", "M", None) for m in range(1, 12)]  # falta dezembro
        items += [{**self.item("MSC Agregada", 1, "2025-01-01T00:00:00Z", "M"), "instituicao": "Câmara"}]
        score = siconfi.pontualidade_score(items, 2025)
        self.assertAlmostEqual(score, round(100 * (6 + 3 + 0.5 + 11) / 22, 1))

    def test_prazo_msc_dezembro_vira_o_ano(self):
        self.assertEqual(str(siconfi._deadline("MSC Agregada", "M", 12, 2025)), "2026-01-31")
        self.assertEqual(str(siconfi._deadline("Relatório Resumido de Execução Orçamentária", "B", 6, 2025)), "2026-01-30")


class IbgeTest(unittest.TestCase):
    def test_parse_agregado_pega_periodo_mais_recente(self):
        payload = [{"resultados": [{"series": [
            {"localidade": {"id": "3550308"}, "serie": {"2025": "11000000", "2026": "11911337"}},
            {"localidade": {"id": "2304400"}, "serie": {"2026": "..."}},
        ]}]}]
        self.assertEqual(ibge.parse_agregado(payload), {"3550308": (2026, 11911337.0)})


class PopulacaoAnoTest(unittest.TestCase):
    def test_ano_mais_proximo_prefere_anterior_no_empate(self):
        self.assertEqual(ibge.closest_year({2022: 1.0, 2024: 2.0, 2025: 3.0}, 2023), (2022, 1.0))
        self.assertEqual(ibge.closest_year({2021: 1.0, 2024: 2.0}, 2023), (2024, 2.0))
        self.assertIsNone(ibge.closest_year({}, 2023))


class TesouroTest(unittest.TestCase):
    def test_parse_fpm_csv(self):
        csv_text = (
            "Município;UF;ANO;Mês;1º Decêndio;2º Decêndio;3º Decêndio;Item transferência;Transferência;\r\n"
            "Acrelândia;AC;2026;09;100;200;300;FPM;FPM;\r\n"
            "Acrelândia;AC;2026;09;10;20;30;FPM;FUNDEB;\r\n"
            "Acrelândia;AC;2026;09;0;0;-1;FPM;AJUSTE FUNDEB;\r\n"
            "Acrelândia;AC;2026;09;50;0;0;FPM 1%;FPM 1%;\r\n"
            "Acrelândia;AC;2026;09;5;5;5;ITR;ITR;\r\n"
            "Outra;AC;2026;09;1;1;1;FPM;FPM;\r\n"
        ).encode("latin-1")
        out = tesouro.parse_fpm_csv(csv_text, {(normalize_name("ACRELÂNDIA"), "AC"): "1200013"})
        self.assertEqual(out, {(2026, 9): {"1200013": {"bruto": 709.0, "liquido": 650.0}}})


class SerieAnualTest(unittest.TestCase):
    def test_painel_fixo_e_cobertura_minima(self):
        def row(m, a, r):
            return {"municipioId": m, "exercicio": a, "receita": r, "despesa": r / 2}
        series = [row("a", 2023, 10), row("b", 2023, 20), row("c", 2023, 5),
                  row("a", 2024, 11), row("b", 2024, 22),
                  row("a", 2025, 12)]
        # 4 municípios no total: 2023 (3/4) e 2024 (2/4) passam com 50%, 2025 (1/4) não.
        serie = consolidar_serie_anual(series, 4, cobertura_minima=0.5)
        self.assertEqual([p["mes"] for p in serie], ["2023", "2024"])
        # Painel = {a, b}: "c" fica fora para não inflar 2023.
        self.assertEqual(serie[0]["receita"], 30)
        self.assertEqual(serie[1]["receita"], 33)
        self.assertEqual(serie[1]["despesa"], 16.5)

    def test_sem_anos_suficientes(self):
        self.assertEqual(consolidar_serie_anual([], 3), [])


if __name__ == "__main__":
    unittest.main()
