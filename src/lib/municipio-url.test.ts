import { describe, expect, it } from "vitest";

import {
  municipioIdFromParam,
  municipioPathParam,
  searchMunicipios,
  slugifyNome,
} from "@/lib/municipio-url";

const lista = [
  { id: "3550308", nome: "São Paulo", uf: "SP", populacao: 11_000_000 },
  { id: "2611606", nome: "Recife", uf: "PE", populacao: 1_500_000 },
  { id: "3304557", nome: "Rio de Janeiro", uf: "RJ", populacao: 6_700_000 },
  { id: "5108402", nome: "Várzea Grande", uf: "MT", populacao: 300_000 },
  { id: "3556206", nome: "Várzea Paulista", uf: "SP", populacao: 120_000 },
  { id: "1100015", nome: "Alta Floresta D'Oeste", uf: "RO", populacao: 22_000 },
];

describe("URL do município", () => {
  it("monta e lê o slug", () => {
    expect(slugifyNome("Alta Floresta D'Oeste")).toBe("alta-floresta-d-oeste");
    expect(municipioPathParam(lista[0])).toBe("3550308-sao-paulo");
    expect(municipioIdFromParam("3550308-sao-paulo")).toBe("3550308");
    expect(municipioIdFromParam("3550308")).toBe("3550308");
    expect(municipioIdFromParam("mock-id")).toBe("mock-id");
  });
});

describe("busca de municípios", () => {
  it("ignora acento e põe o começo do nome primeiro", () => {
    expect(searchMunicipios(lista, "varzea").map((m) => m.id)).toEqual(["5108402", "3556206"]);
    expect(searchMunicipios(lista, "paulo").map((m) => m.id)).toEqual(["3550308"]);
  });

  it("aceita UF depois do nome e código IBGE", () => {
    expect(searchMunicipios(lista, "várzea/SP").map((m) => m.id)).toEqual(["3556206"]);
    expect(searchMunicipios(lista, "varzea mt").map((m) => m.id)).toEqual(["5108402"]);
    expect(searchMunicipios(lista, "2611").map((m) => m.nome)).toEqual(["Recife"]);
    expect(searchMunicipios(lista, "  ")).toEqual([]);
  });
});
