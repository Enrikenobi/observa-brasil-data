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
