import { describe, expect, it } from "vitest";

import { formatarDocumento, fraseConcentracao, linkCompraPncp } from "@/lib/contratos-pncp";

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
});
