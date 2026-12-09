import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, observaApi } from "@/lib/api/client";
import { makeSnapshotFixture } from "@/lib/api/test-fixtures";

function mockFetch(response: Partial<Response>) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(response as Response);
}

describe("observa api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("fetches and adapts the configured snapshot endpoint", async () => {
    vi.stubEnv("VITE_OBSERVA_API_URL", "https://api.example.test/");
    mockFetch({
      json: () => Promise.resolve(makeSnapshotFixture()),
      ok: true,
    });

    const snapshot = await observaApi.getSnapshot();

    expect(fetch).toHaveBeenCalledWith("https://api.example.test/snapshot", {
      headers: { accept: "application/json" },
      signal: undefined,
    });
    expect(snapshot.municipios[0]?.nome).toBe("Manaus");
    expect(snapshot.receitasMunicipais).toEqual([]);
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
