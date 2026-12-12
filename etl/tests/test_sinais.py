import unittest

from observa_etl import sinais

EMERGENCIA = ("Lei 14.133/2021, Art. 75, VIII", "Dispensa de Licitação: nos casos de emergência ou de calamidade pública")
VALOR_BAIXO = ("Lei 14.133/2021, Art. 75, II", "Dispensa de Licitação: para contratação que envolva valores inferiores a R$ 50.000,00")
ARTISTA = ("Lei 14.133/2021, Art. 74, II", "Inexigibilidade: contratação de profissional do setor artístico")


class MotivoTest(unittest.TestCase):
    def test_rotulos(self):
        self.assertEqual(sinais.motivo(*EMERGENCIA), "emergência ou calamidade")
        self.assertEqual(sinais.motivo(*VALOR_BAIXO), "valor baixo")
        self.assertEqual(sinais.motivo(*ARTISTA), "artista")
        self.assertEqual(sinais.motivo("Lei 14.133/2021, Art. 74, I", "aquisição de materiais que só possam ser fornecidos por produtor exclusivo"), "fornecedor exclusivo")
        self.assertIsNone(sinais.motivo("Lei 14.133/2021, Art. 75, IV", "Dispensa: aquisição de componentes"))
        self.assertIsNone(sinais.motivo(None, None))


class CompraTest(unittest.TestCase):
    def item(self, esfera="M", mod=8, ident="04274064000131-1-000001/2025"):
        return {"orgaoEntidade": {"esferaId": esfera}, "numeroControlePNCP": ident, "modalidadeId": mod,
                "amparoLegal": {"codigo": 38, "nome": EMERGENCIA[0]}}

    def test_so_municipal_sem_licitacao(self):
        self.assertEqual(sinais.compra_municipal(self.item()), ("04274064000131-1-000001/2025", [8, 38]))
        self.assertIsNone(sinais.compra_municipal(self.item(esfera="F")))
        self.assertIsNone(sinais.compra_municipal(self.item(mod=6)))
        self.assertIsNone(sinais.compra_municipal(self.item(ident="lixo")))

    def test_chaves(self):
        self.assertEqual(sinais.chave_compra("04274064000131-1-000001/2025"), (4274064000131, 2025, 1))
        self.assertEqual(sinais.id_contrato(4274064000131, 2025, 64), "04274064000131-2-000064/2025")
        self.assertIsNone(sinais.chave_compra("x"))

    def test_detalhe(self):
        det = sinais.detalhe_compra({"modalidadeId": 8, "modalidadeNome": "Dispensa", "orcamentoSigilosoCodigo": 3,
                                     "amparoLegal": {"nome": EMERGENCIA[0], "descricao": EMERGENCIA[1]}})
        self.assertEqual(det, {"mod": 8, "modalidade": "Dispensa", "lei": EMERGENCIA[0],
                               "motivo": "emergência ou calamidade", "sigilo": "total", "conferido": True})
        self.assertIsNone(sinais.detalhe_compra({"modalidadeId": 6, "orcamentoSigilosoCodigo": 1})["sigilo"])


class ListagemTest(unittest.TestCase):
    def test_pula_pagina_fora_do_ar(self):
        item = {"orgaoEntidade": {"esferaId": "M"}, "modalidadeId": 8, "amparoLegal": {"codigo": 38, "nome": "x"}}

        def buscar(_path, params):
            if params["pagina"] == 2:
                raise RuntimeError("HTTP Error 503")
            n = params["pagina"]
            mod = params["codigoModalidadeContratacao"]
            return {"totalPaginas": 3, "data": [{**item, "modalidadeId": mod, "numeroControlePNCP": f"04274064000131-1-{mod}{n:05d}/2025"}]}

        original = sinais._pagina.__defaults__
        sinais._pagina.__defaults__ = (2, 0)
        try:
            out = sinais.build_compras_mes(2025, 1, buscar=buscar)
        finally:
            sinais._pagina.__defaults__ = original
        self.assertEqual(out["falhas"], ["8:2", "9:2"])
        self.assertEqual(len(out["compras"]), 4)

    def test_primeira_pagina_fora_do_ar_derruba(self):
        def buscar(_path, _params):
            raise RuntimeError("HTTP Error 503")

        original = sinais._pagina.__defaults__
        sinais._pagina.__defaults__ = (1, 0)
        try:
            with self.assertRaises(RuntimeError):
                sinais.build_compras_mes(2025, 1, buscar=buscar)
        finally:
            sinais._pagina.__defaults__ = original


class CacheTest(unittest.TestCase):
    def test_da_listagem_sem_sigilo(self):
        det = sinais.detalhe_da_listagem([8, 38], {38: list(EMERGENCIA)})
        self.assertEqual(det["motivo"], "emergência ou calamidade")
        out = sinais.sinais_contrato({"pncp": "p", "valor": 1.0}, det, None)
        self.assertTrue(out["semLicitacao"])
        self.assertNotIn("conferido", out)

    def test_volta_do_publicado(self):
        det = sinais.detalhe_compra({"modalidadeId": 8, "modalidadeNome": "Dispensa", "orcamentoSigilosoCodigo": 3,
                                     "amparoLegal": {"nome": EMERGENCIA[0], "descricao": EMERGENCIA[1]}})
        publicado = sinais.sinais_contrato({"pncp": "p", "valor": 1.0}, det, "c")
        self.assertEqual(sinais.detalhe_publicado(publicado), det)
        licitado = sinais.detalhe_compra({"modalidadeId": 6, "modalidadeNome": "Pregão - Eletrônico", "orcamentoSigilosoCodigo": 1})
        self.assertEqual(sinais.detalhe_publicado(sinais.sinais_contrato({"pncp": "p", "valor": 1.0}, licitado, None))["modalidade"], "Pregão - Eletrônico")
        self.assertIsNone(sinais.detalhe_publicado({"pncp": "p", "modalidade": "Dispensa"}))


class PublicacaoTest(unittest.TestCase):
    def test_sinais_contrato(self):
        c = {"pncp": "04274064000131-1-000001/2025", "valor": 10.0}
        det = {"mod": 8, "modalidade": "Dispensa", "lei": EMERGENCIA[0], "motivo": "emergência ou calamidade", "sigilo": "total"}
        out = sinais.sinais_contrato(c, det, "04274064000131-2-000001/2025")
        self.assertTrue(out["semLicitacao"])
        self.assertEqual(out["sigilo"], "total")
        self.assertEqual(out["contrato"], "04274064000131-2-000001/2025")
        self.assertEqual(sinais.sinais_contrato({**c, "ni": "123"}, None, None)["ni"], "123")
        licitada = sinais.sinais_contrato(c, {"mod": 6, "modalidade": "Pregão - Eletrônico", "lei": "x", "motivo": None, "sigilo": None}, None)
        self.assertEqual(licitada, {"pncp": c["pncp"], "valor": 10.0, "modalidade": "Pregão - Eletrônico"})
        self.assertEqual(sinais.sinais_contrato(c, None, None), {"pncp": c["pncp"], "valor": 10.0})

    def test_resumo_cidade(self):
        amparos = {38: list(EMERGENCIA), 19: list(VALOR_BAIXO), 7: list(ARTISTA)}
        linhas = [(0, -1, 10, 1000.0), (8, 38, 1, 500.0), (8, 19, 4, 40.0), (9, 7, 2, 60.0)]
        r = sinais.resumo_cidade(linhas, amparos)
        self.assertEqual(r["total"], {"quantidade": 17, "valor": 1600.0})
        sem = r["semLicitacao"]
        self.assertEqual((sem["quantidade"], sem["valor"]), (7, 600.0))
        self.assertEqual(sem["dispensa"], {"quantidade": 5, "valor": 540.0})
        self.assertEqual(sem["inexigibilidade"], {"quantidade": 2, "valor": 60.0})
        self.assertEqual([m["motivo"] for m in sem["motivos"]], ["emergência ou calamidade", "artista", "valor baixo"])

    def test_meses(self):
        meses = sinais.meses_do_ano(2025)
        self.assertEqual(meses[:4], ["2024-10", "2024-11", "2024-12", "2025-01"])
        self.assertEqual(len(meses), 15)


if __name__ == "__main__":
    unittest.main()
