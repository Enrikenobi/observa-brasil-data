import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { observaApi } from "@/lib/api/client";
import { makeSnapshotFixture } from "@/lib/api/test-fixtures";
import { getObservaDomainData, resetObservaDomainDataCache } from "@/lib/data-repository";

describe("observa data repository", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    resetObservaDomainDataCache();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("returns mock data when mock mode is active", async () => {
    vi.stubEnv("VITE_OBSERVA_DATA_SOURCE", "mock");
    const getSnapshot = vi.spyOn(observaApi, "getSnapshot");

    const result = await getObservaDomainData();

    expect(result.source.kind).toBe("mock");
    expect(result.source.coverage).toBe("Completa");
    expect(result.data.municipios.length).toBeGreaterThan(0);
    expect(getSnapshot).not.toHaveBeenCalled();
  });

  it("falls back to mock data when api mode has no base URL", async () => {
    vi.stubEnv("VITE_OBSERVA_DATA_SOURCE", "api");
    vi.stubEnv("VITE_OBSERVA_API_URL", "");
    const getSnapshot = vi.spyOn(observaApi, "getSnapshot");

    const result = await getObservaDomainData();

    expect(result.source.kind).toBe("api-fallback");
    expect(result.source.label).toContain("sem URL");
    expect(result.data.municipios.length).toBeGreaterThan(0);
    expect(getSnapshot).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "api_snapshot_fallback",
        reason: "missing_api_url",
        scope: "observa-data-api",
      }),
    );
  });

  it("returns API data when api mode loads a valid snapshot", async () => {
    vi.stubEnv("VITE_OBSERVA_DATA_SOURCE", "api");
    vi.stubEnv("VITE_OBSERVA_API_URL", "https://api.example.test");
    vi.spyOn(observaApi, "getSnapshot").mockResolvedValue({
      ...makeSnapshotFixture(),
      fontesDados: [
        {
          id: "siconfi",
          nome: "SICONFI",
          orgao: "Tesouro Nacional",
          periodicidade: "Bimestral",
          ultimaAtualizacao: "2026-06-04",
        },
      ],
      contratosMunicipais: [],
      despesasMunicipais: [],
      indicadoresMunicipais: [],
      receitasMunicipais: [],
      seriesHistoricasMunicipais: [],
      serieHistoricaNacional: [],
      municipiosSemDados: [],
    });

    const result = await getObservaDomainData();

    expect(result.source.kind).toBe("api");
    expect(result.source.coverage).toBe("Completa");
    expect(result.source.updatedAt).toBe("2026-06-08T12:00:00Z");
    expect(result.data.municipios[0]?.nome).toBe("Manaus");
    expect(console.info).toHaveBeenCalledWith(
      expect.objectContaining({
        apiBaseUrl: "https://api.example.test",
        coverage: "Completa",
        event: "api_snapshot_load_succeeded",
        scope: "observa-data-api",
      }),
    );
  });

  it("falls back to mock data when api loading fails", async () => {
    vi.stubEnv("VITE_OBSERVA_DATA_SOURCE", "api");
    vi.stubEnv("VITE_OBSERVA_API_URL", "https://api.example.test");
    vi.spyOn(observaApi, "getSnapshot").mockRejectedValue(new Error("network error"));

    const result = await getObservaDomainData();

    expect(result.source.kind).toBe("api-fallback");
    expect(result.source.coverage).toBe("Completa");
    expect(result.source.label).toContain("Falha");
    expect(result.data.municipios.length).toBeGreaterThan(0);
    expect(console.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        errorMessage: "network error",
        event: "api_snapshot_load_failed",
        reason: "api_load_failed",
        scope: "observa-data-api",
      }),
    );
  });
});
