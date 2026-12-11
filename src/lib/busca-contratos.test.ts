import { describe, expect, it } from "vitest";

import { buscaContratosFiltroSchema, filtroDoTexto } from "./busca-contratos";

describe("busca de contratos", () => {
  it("reconhece CNPJ digitado com ou sem pontuação", () => {
    expect(filtroDoTexto("11.222.333/0001-44")).toEqual({ ni: "11222333000144" });
    expect(filtroDoTexto("11222333000144")).toEqual({ ni: "11222333000144" });
    expect(filtroDoTexto(" asfalto ")).toEqual({ q: "asfalto" });
  });

  it("exige palavra de 3 letras, CNPJ ou cidade", () => {
    expect(buscaContratosFiltroSchema.safeParse({ q: "as" }).success).toBe(false);
    expect(buscaContratosFiltroSchema.safeParse({ q: "asfalto", uf: "MG" }).success).toBe(true);
    expect(buscaContratosFiltroSchema.safeParse({ ibge: "3106200" }).success).toBe(true);
    expect(buscaContratosFiltroSchema.safeParse({ uf: "MG" }).success).toBe(false);
  });
});
