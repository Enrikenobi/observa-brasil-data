import { describe, expect, it } from "vitest";

import { comparar, taxaAgregada } from "@/lib/saude";

describe("saude", () => {
  it("agrega somando óbitos e nascidos", () => {
    expect(
      taxaAgregada([
        { uf: "RO", mortInfantil: 10, mortInfantilNascidos: 1000 },
        { uf: "RO", mortInfantil: 20, mortInfantilNascidos: 100 },
        { uf: "RO", mortInfantil: null, mortInfantilNascidos: null },
      ]),
    ).toBe(10.9);
    expect(taxaAgregada([])).toBeNull();
  });

  it("compara com a referência", () => {
    expect(comparar(12, 12.5)).toBe("parecida com a média");
    expect(comparar(20, 12)).toBe("acima da média");
    expect(comparar(8, 12)).toBe("abaixo da média");
    expect(comparar(8, null)).toBeNull();
  });
});
