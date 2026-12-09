import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, observaApi } from "@/lib/api/client";
import { makeIndiceV2Fixture, makeSnapshotFixture } from "@/lib/api/test-fixtures";

function mockFetch(response: Partial<Response>) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(response as Response);
}

describe("observa api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("loads the v2 index from a data folder and expands the compact rows", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "/data/v2/");
    mockFetch({ json: () => Promise.resolve(makeIndiceV2Fixture()), ok: true });

    const data = await observaApi.getSnapshot();

    expect(fetch).toHaveBeenCalledWith("/data/v2/indice.json", {
      headers: { accept: "application/json" },
      signal: undefined,
    });
    expect(data.municipios).toHaveLength(1);
    expect(data.municipios[0]).toMatchObject({
      id: "1302603",
      nome: "Manaus",
      receita: 9000,
      idh: null,
      pib: undefined,
    });
    expect(data.receitasMunicipais.find((r) => r.origem === "FPM")?.valor).toBe(1200);
    expect(data.despesasMunicipais.find((d) => d.funcao === "Saúde")?.valor).toBe(2000);
    expect(data.municipiosSemDados[0]?.nome).toBe("Japurá");
    expect(data.serieHistoricaNacional[0]?.exercicio).toBe(2025);
  });

  it("loads one municipality file by IBGE code", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "/data/v2");
    mockFetch({
      json: () =>
        Promise.resolve({
          versao: 2,
          codigoIbge: "1302603",
          nome: "Manaus",
          uf: "AM",
          atualizadoEm: "2026-12-10",
          serieHistorica: [
            { exercicio: 2025, receita: 9000, despesa: 8500, fpm: 1200, receitaPropria: 3000 },
          ],
          indicadores: [],
          dca: {},
        }),
      ok: true,
    });

    const detalhe = await observaApi.getMunicipioDetalhe("1302603");

    expect(fetch).toHaveBeenCalledWith("/data/v2/municipios/1302603.json", expect.anything());
    expect(detalhe.serieHistorica[0]).toMatchObject({ municipioId: "1302603", receita: 9000 });
    await expect(observaApi.getMunicipioDetalhe("../x")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetches a static snapshot file directly when the URL ends in .json", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "/data/snapshot.json");
    mockFetch({
      json: () => Promise.resolve(makeSnapshotFixture()),
      ok: true,
    });

    await observaApi.getSnapshot();

    expect(fetch).toHaveBeenCalledWith("/data/snapshot.json", {
      headers: { accept: "application/json" },
      signal: undefined,
    });
  });

  it("accepts the public-data snapshot shape with missing indicators as null", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "/data/snapshot.json");
    const fixture = makeSnapshotFixture();
    mockFetch({
      json: () =>
        Promise.resolve({
          ...fixture,
          municipios: [
            {
              ...fixture.municipios[0],
              codigoIbge: "1302603",
              eficiencia: null,
              idh: null,
              pib: 103_000,
              pibAno: 2023,
              pibPerCapita: 49_000,
              regiao: "Norte",
            },
          ],
          seriesHistoricasMunicipais: [
            {
              despesa: 9000,
              exercicio: 2025,
              fpm: 900,
              municipioId: "1302603",
              receita: 9500,
              receitaPropria: 3000,
            },
          ],
          metadata: {
            ...fixture.metadata,
            camposSimulados: ["IDHM", "Score municipal"],
            exercicioFiscal: 2025,
            fontes: ["ibge", "siconfi"],
          },
        }),
      ok: true,
    });

    const snapshot = await observaApi.getSnapshot();

    expect(snapshot.municipios[0]?.idh).toBeNull();
    expect(snapshot.municipios[0]?.pibPerCapita).toBe(49_000);
    expect(snapshot.seriesHistoricasMunicipais[0]?.score).toBeUndefined();
    expect(snapshot.metadata.camposSimulados).toEqual(["IDHM", "Score municipal"]);
  });

  it("throws a typed error when API URL is missing", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "");

    await expect(observaApi.getSnapshot()).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
    });
  });

  it("throws a typed error for non-OK responses", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "https://api.example.test");
    mockFetch({
      json: () => Promise.resolve({ error: "invalid_token" }),
      ok: false,
      status: 401,
    });

    await expect(observaApi.getSnapshot()).rejects.toBeInstanceOf(ApiError);
    await expect(observaApi.getSnapshot()).rejects.toMatchObject({
      payload: { error: "invalid_token" },
      status: 401,
    });
  });
});
