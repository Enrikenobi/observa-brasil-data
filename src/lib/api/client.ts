import { adaptApiSnapshot } from "@/lib/api/adapters";
import { getObservaApiBaseUrl } from "@/lib/data-source";

type FetchOptions = {
  signal?: AbortSignal;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly payload: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function fetchJson(path: string, options: FetchOptions = {}) {
  const baseUrl = getObservaApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError("VITE_OBSERVA_API_URL não configurada.", 0, null);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    headers: { accept: "application/json" },
    signal: options.signal,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError("Falha ao buscar dados públicos municipais.", response.status, payload);
  }

  return payload;
}

export const observaApi = {
  async getSnapshot(options?: FetchOptions) {
    // Uma URL terminada em .json aponta direto para o arquivo estático gerado
    // pelo ETL (ex.: /data/snapshot.json); qualquer outra é a base da API.
    const path = getObservaApiBaseUrl()?.endsWith(".json") ? "" : "/snapshot";
    const payload = await fetchJson(path, options);
    return adaptApiSnapshot(payload);
  },
};
