export type ObservaDataSourceMode = "mock" | "api";

export type ObservaDataSourceInfo = {
  kind: "mock" | "api-fallback";
  label: string;
  updatedAt: string;
  requestedMode: ObservaDataSourceMode;
  apiBaseUrl?: string;
  isFallback: boolean;
};

export const mockDataSource = {
  kind: "mock",
  label: "Dados fictícios para demonstração",
  updatedAt: "2026-06-02",
} as const;

function normalizeDataSourceMode(value: string | undefined): ObservaDataSourceMode {
  return value?.toLowerCase() === "api" ? "api" : "mock";
}

export function getObservaDataSourceMode(): ObservaDataSourceMode {
  return normalizeDataSourceMode(import.meta.env.VITE_OBSERVA_DATA_SOURCE);
}

export function getObservaApiBaseUrl() {
  return import.meta.env.VITE_OBSERVA_API_URL?.replace(/\/$/, "");
}

export function getActiveDataSource(): ObservaDataSourceInfo {
  const requestedMode = getObservaDataSourceMode();
  const apiBaseUrl = getObservaApiBaseUrl();

  if (requestedMode === "api") {
    return {
      kind: "api-fallback",
      label: apiBaseUrl
        ? "API configurada; usando mock ate ativar consultas"
        : "API selecionada sem URL; usando mock",
      updatedAt: mockDataSource.updatedAt,
      requestedMode,
      apiBaseUrl,
      isFallback: true,
    };
  }

  return {
    kind: "mock",
    label: mockDataSource.label,
    updatedAt: mockDataSource.updatedAt,
    requestedMode,
    isFallback: false,
  };
}
