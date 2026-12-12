import { describe, expect, it } from "vitest";

import type { SinaisMunicipio } from "@/lib/api/contracts-sinais";
import {
  diasDeEmpresa,
  etiquetasContrato,
  etiquetasFornecedor,
  resumoFornecedores,
  sancoesNaData,
  formatarDocumento,
  fraseConcentracao,
  fraseSemLicitacao,
  linkCompraPncp,
  linkContratoPncp,
  sinaisDoContrato,
} from "@/lib/contratos-pncp";

describe("contratos-pncp", () => {
  it("monta o link da compra", () => {
    expect(linkCompraPncp("02362976000130-1-000023/2025")).toBe(
      "https://pncp.gov.br/app/editais/02362976000130/2025/23",
    );
    expect(linkCompraPncp(null)).toBeNull();
  });

  it("formata CNPJ e mantém CPF mascarado", () => {
    expect(formatarDocumento("11222333000144")).toBe("11.222.333/0001-44");
    expect(formatarDocumento("***.456.789-**")).toBe("***.456.789-**");
  });

  it("descreve a concentração", () => {
    expect(fraseConcentracao(62, 90, 12)).toContain("Mais da metade");
    expect(fraseConcentracao(10, 30, 40)).toBe(
      "O maior fornecedor ficou com 10% do valor e os cinco maiores com 30%, entre 40 fornecedores.",
    );
    expect(fraseConcentracao(null, null, 0)).toBeNull();
  });

  it("monta o link do contrato só para número de contrato", () => {
    expect(linkContratoPncp("04274064000131-2-000002/2025")).toBe(
      "https://pncp.gov.br/app/contratos/04274064000131/2025/2",
    );
    expect(linkContratoPncp("04274064000131-1-000001/2025")).toBeNull();
    expect(linkContratoPncp(undefined)).toBeNull();
  });

  it("descreve concentração a partir de 30%", () => {
    expect(fraseConcentracao(35, 60, 40)).toContain("30% ou mais");
  });

  const sinais: SinaisMunicipio = {
    ano: 2025,
    total: { quantidade: 65, valor: 1000 },
    semLicitacao: {
      quantidade: 12,
      valor: 400,
      dispensa: { quantidade: 10, valor: 380 },
      inexigibilidade: { quantidade: 2, valor: 20 },
      motivos: [{ motivo: "emergência ou calamidade", quantidade: 1, valor: 333 }],
    },
    contratos: [
      {
        pncp: "04274064000131-1-000001/2025",
        valor: 33266449.93,
        contrato: "04274064000131-2-000002/2025",
        modalidade: "Dispensa",
        semLicitacao: true,
        lei: "Lei 14.133/2021, Art. 75, VIII",
        motivo: "emergência ou calamidade",
        sigilo: "total",
      },
    ],
  };

  it("acha os sinais do contrato pela contratação e pelo valor", () => {
    const s = sinaisDoContrato(sinais, {
      pncp: "04274064000131-1-000001/2025",
      valor: 33266449.93,
    });
    expect(s?.contrato).toBe("04274064000131-2-000002/2025");
    expect(sinaisDoContrato(sinais, { pncp: "04274064000131-1-000001/2025", valor: 1 })).toBeNull();
    expect(sinaisDoContrato(null, { pncp: "x", valor: 1 })).toBeNull();
  });

  it("separa contratos de mesma contratação e mesmo valor", () => {
    const base = { pncp: "95725024000114-1-000116/2025", valor: 190000 };
    const dois: SinaisMunicipio = {
      ano: 2025,
      contratos: [
        { ...base, ni: "82374646000101", contrato: "95725024000114-2-000415/2025" },
        { ...base, ni: "59061490000189", contrato: "95725024000114-2-000621/2025" },
      ],
    };
    expect(sinaisDoContrato(dois, { ...base, ni: "59061490000189" }, 1)?.contrato).toBe(
      "95725024000114-2-000621/2025",
    );
    expect(sinaisDoContrato(dois, { ...base, ni: "59061490000189" })?.contrato).toBe(
      "95725024000114-2-000621/2025",
    );
  });

  it("gera etiquetas factuais, sem palavras de acusação", () => {
    const etiquetas = etiquetasContrato(sinais.contratos[0]);
    expect(etiquetas.map((e) => e.rotulo)).toEqual([
      "Sem licitação · emergência ou calamidade",
      "Orçamento sigiloso",
    ]);
    expect(etiquetas[0].explicacao).toContain("Art. 75, VIII");
    const texto = etiquetas.map((e) => `${e.rotulo} ${e.explicacao} ${e.normal}`).join(" ");
    expect(texto).not.toMatch(/corrup|fraude|suspeit|irregular|desvio/i);
    expect(etiquetasContrato({ pncp: "x", valor: 1, modalidade: "Pregão - Eletrônico" })).toEqual(
      [],
    );
  });

  it("resume os contratos sem licitação da cidade", () => {
    expect(fraseSemLicitacao(sinais)).toBe(
      "Pelo menos 12 dos 65 contratos de 2025 saíram sem licitação (10 por dispensa e 2 por inexigibilidade), somando 40% do valor contratado.",
    );
    expect(fraseSemLicitacao({ ano: 2025, contratos: [] })).toBeNull();
  });
});

describe("sinais dos fornecedores", () => {
  const ficha = {
    nome: "ALFA LTDA",
    abertura: "2025-01-10",
    situacao: "ativa",
    capital: 10_000,
    socios: [
      {
        nome: "JOSE DA SILVA",
        tipo: "PF",
        qualificacao: "Sócio-Administrador",
        candidaturas: [
          {
            ano: 2024,
            cargo: "Vereador",
            municipio: "Manacapuru",
            uf: "AM",
            eleito: true,
            cpfConfere: false,
            mesmaCidade: true,
          },
        ],
      },
    ],
    sancoes: [{ cadastro: "CEIS", categoria: "Inidoneidade", inicio: "2025-01-01", orgao: "X" }],
  };

  it("marca sanção, empresa nova, capital e sócio candidato", () => {
    const e = etiquetasFornecedor({ data: "2025-03-01", valor: 200_000 }, ficha);
    expect(e.map((x) => x.chave)).toEqual(["sancao", "empresa-nova", "capital", "socio-candidato"]);
    expect(e[3].explicacao).toContain("mesmo nome");
    expect(e[3].explicacao).not.toMatch(/suspeit|corrup|irregular/i);
  });

  it("não marca nada para empresa antiga, sem sanção e contrato proporcional", () => {
    const e = etiquetasFornecedor(
      { data: "2026-03-01", valor: 50_000 },
      { ...ficha, sancoes: [], socios: [] },
    );
    expect(e).toEqual([]);
    expect(etiquetasFornecedor({ data: "2026-03-01", valor: 1 }, null)).toEqual([]);
  });

  it("sanção só vale dentro do período", () => {
    const s = [
      { cadastro: "CEIS", categoria: "x", orgao: "y", inicio: "2024-01-01", fim: "2024-12-31" },
    ];
    expect(sancoesNaData(s, "2024-06-01")).toHaveLength(1);
    expect(sancoesNaData(s, "2025-06-01")).toHaveLength(0);
    expect(diasDeEmpresa("2025-01-01", "2025-01-31")).toBe(30);
  });

  it("resume a cidade sem nota de risco", () => {
    expect(resumoFornecedores({ a: ficha }, "2026-12-12")).toEqual({
      total: 1,
      sancaoHoje: 1,
      socioCandidato: 1,
      socioServidor: 0,
      inativas: 0,
    });
  });
});

describe("sócio na folha", () => {
  it("marca só quando o vínculo é na cidade que contratou", () => {
    const vinc = {
      municipio: "Agua Branca",
      uf: "PB",
      orgao: "Prefeitura de Água Branca",
      cargo: "Secretario de obras",
      vinculo: "Comissionados",
      de: "202502",
      ate: "202507",
      mesmaCidade: true,
    };
    const ficha = {
      socios: [{ nome: "JOSE", tipo: "PF", qualificacao: "Sócio", servidor: [vinc] }],
      sancoes: [],
    };
    const e = etiquetasFornecedor({ data: "2025-03-01", valor: 1 }, ficha);
    expect(e.map((x) => x.chave)).toEqual(["socio-servidor"]);
    expect(e[0].explicacao).toContain("de 02/2025 a 07/2025");
    const fora = {
      ...ficha,
      socios: [{ ...ficha.socios[0], servidor: [{ ...vinc, mesmaCidade: false }] }],
    };
    expect(etiquetasFornecedor({ data: "2025-03-01", valor: 1 }, fora)).toEqual([]);
  });
});
