import { observaSnapshotSchema } from "./contracts";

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

function getApiBaseUrl() {
  return import.meta.env.VITE_OBSERVA_API_URL?.replace(/\/$/, "");
}

async function fetchJson(path: string, options: FetchOptions = {}) {
  const baseUrl = getApiBaseUrl();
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
    const payload = await fetchJson("/snapshot", options);
    return observaSnapshotSchema.parse(payload);
  },
};
