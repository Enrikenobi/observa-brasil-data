import { describe, expect, it } from "vitest";

import { getMunicipioAnalytics, getRegionalAnalytics, groupByMunicipio } from "@/lib/analytics";
import type { Municipio } from "@/lib/observa-data";

const real: Municipio = {
  codigoIbge: "2304400",
  despesa: 15_000,
  eficiencia: null,
  id: "2304400",
  idh: null,
  nome: "Fortaleza",
  pib: 80_000,
  pibAno: 2023,
  pibPerCapita: 31_000,
  populacao: 2_582_360,
  porte: "Metrópole",
  receita: 16_000,
  receitaPerCapita: 6_196,
  regiao: "Nordeste",
  status: "Saudável",
  transparencia: 40,
  uf: "CE",
};

describe("analytics com snapshot de dados públicos", () => {
  it("usa PIB e região reais e não completa receitas com o mock", () => {
    const analytics = getMunicipioAnalytics(real);

    expect(analytics.pibPerCapita).toBe(31_000);
    expect(analytics.pib).toBe(80_000);
    expect(analytics.regiao).toBe("Nordeste");
    expect(analytics.transferencias).toBe(0);
    expect(analytics.idhm).toBeNull();
    expect(analytics.alerts.map((alert) => alert.id)).toContain("2304400-transparencia");
  });

  it("não inventa score, educação, saúde nem PIB para município real", () => {
    const analytics = getMunicipioAnalytics({ ...real, pib: undefined, pibPerCapita: undefined });

    expect(analytics.score).toBeNull();
    expect(analytics.scoreBreakdown.educacao).toBeNull();
    expect(analytics.scoreBreakdown.saude).toBeNull();
    expect(analytics.scoreBreakdown.infraestrutura).toBeNull();
    expect(analytics.scoreBreakdown.transparencia).toBe(40);
    expect(analytics.pib).toBeNull();
    expect(analytics.pibPerCapita).toBeNull();
    expect(analytics.alerts.map((alert) => alert.id)).not.toContain("2304400-score");

    const [regiao] = getRegionalAnalytics([real]);
    expect(regiao.score).toBeNull();
    expect(regiao.educacao).toBeNull();
    expect(regiao.saude).toBeNull();
  });

  it("calcula dependência fiscal a partir das receitas reais informadas", () => {
    const analytics = getMunicipioAnalytics(real, {
      receitas: [
        { exercicio: 2025, fonteId: "siconfi", municipioId: real.id, origem: "FPM", valor: 2_000 },
        { exercicio: 2025, fonteId: "siconfi", municipioId: real.id, origem: "ISS", valor: 3_000 },
      ],
    });

    expect(analytics.fpm).toBe(2_000);
    expect(analytics.dependenciaFiscal).toBeCloseTo(2_000 / 16_000);
  });

  it("usa receita própria e transferências declaradas quando o snapshot traz", () => {
    const analytics = getMunicipioAnalytics({
      ...real,
      receitaPropria: 6_000,
      transferencias: 7_000,
    });

    expect(analytics.receitaPropria).toBe(6_000);
    expect(analytics.transferencias).toBe(7_000);
    expect(analytics.dependenciaFiscal).toBeCloseTo(7_000 / 16_000);
  });

  it("deixa eficiência regional nula quando nenhum município tem o dado", () => {
    const [nordeste] = getRegionalAnalytics([real]);

    expect(nordeste?.eficiencia).toBeNull();
    expect(nordeste?.transparencia).toBe(40);
  });
});

describe("groupByMunicipio", () => {
  it("agrupa as linhas por município mantendo a ordem", () => {
    const rows = [
      { municipioId: "1", valor: 1 },
      { municipioId: "2", valor: 2 },
      { municipioId: "1", valor: 3 },
    ];
    const grouped = groupByMunicipio(rows);
    expect(grouped.get("1")?.map((row) => row.valor)).toEqual([1, 3]);
    expect(grouped.get("2")?.map((row) => row.valor)).toEqual([2]);
    expect(grouped.get("3")).toBeUndefined();
  });
});
