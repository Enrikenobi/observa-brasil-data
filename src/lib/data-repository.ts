import { sumSerieHistorica, type ApiDomainData } from "@/lib/api/adapters";
import { observaApi } from "@/lib/api/client";
import { logApiDiagnostic, logApiErrorDiagnostic } from "@/lib/api/diagnostics";
import {
  getActiveDataSource,
  getApiDataSource,
  getApiFallbackDataSource,
  getObservaApiBaseUrl,
  getObservaDataSourceMode,
  mockDataSource,
  type ObservaDataSourceInfo,
} from "@/lib/data-source";
import {
  alertas,
  composicaoDespesas,
  composicaoReceitas,
  contratos,
  fontesDados,
  fpmSerie,
  getContratosMunicipais,
  getMunicipioDespesas,
  getMunicipioIndicadores,
  getMunicipioReceitas,
  getMunicipioSerieHistorica,
  indicadoresSocio,
  municipios,
  relatorios,
  serieReceitaDespesa,
} from "@/lib/observa-data";

export type ObservaRepositoryResult = {
  data: ApiDomainData;
  source: ObservaDataSourceInfo;
};

function byMunicipio<T extends { municipioId: string }>(
  rowsFactory: (municipioId: string) => T[],
): T[] {
  return municipios.flatMap((municipio) => rowsFactory(municipio.id));
}

export function getMockDomainData(): ApiDomainData {
  const seriesHistoricasMunicipais = byMunicipio(getMunicipioSerieHistorica);
  return {
    alertas,
    composicaoDespesas,
    composicaoReceitas,
    contratos,
    contratosMunicipais: getContratosMunicipais(),
    despesasMunicipais: byMunicipio(getMunicipioDespesas),
    fontesDados,
    fpmSerie,
    indicadoresMunicipais: byMunicipio(getMunicipioIndicadores),
    indicadoresSocio,
    metadata: {
      cobertura: mockDataSource.coverage,
      dataAtualizacao: mockDataSource.updatedAt,
    },
    municipios,
    receitasMunicipais: byMunicipio(getMunicipioReceitas),
    relatorios,
    serieReceitaDespesa,
    seriesHistoricasMunicipais,
    serieHistoricaNacional: sumSerieHistorica(seriesHistoricasMunicipais),
    municipiosSemDados: [],
  };
}

let snapshotPromise: Promise<ApiDomainData> | null = null;

function loadApiSnapshot() {
  snapshotPromise ??= observaApi.getSnapshot();
  return snapshotPromise;
}

export function resetObservaDomainDataCache() {
  snapshotPromise = null;
}

export async function getObservaDomainData(): Promise<ObservaRepositoryResult> {
  const requestedMode = getObservaDataSourceMode();
  const apiBaseUrl = getObservaApiBaseUrl();

  if (requestedMode === "mock") {
    return {
      data: getMockDomainData(),
      source: getActiveDataSource(),
    };
  }

  if (!apiBaseUrl) {
    logApiDiagnostic("api_snapshot_fallback", {
      reason: "missing_api_url",
    });

    return {
      data: getMockDomainData(),
      source: getApiFallbackDataSource("API selecionada sem URL; usando mock"),
    };
  }

  const startedAt = performance.now();
  logApiDiagnostic("api_snapshot_load_started", { apiBaseUrl });

  try {
    const data = await loadApiSnapshot();
    logApiDiagnostic("api_snapshot_load_succeeded", {
      apiBaseUrl,
      coverage: data.metadata.cobertura,
      elapsedMs: Math.round(performance.now() - startedAt),
    });

    return {
      data,
      source: getApiDataSource(data.metadata),
    };
  } catch (error) {
    snapshotPromise = null;
    logApiErrorDiagnostic("api_snapshot_load_failed", error, {
      apiBaseUrl,
      elapsedMs: Math.round(performance.now() - startedAt),
      reason: "api_load_failed",
    });

    return {
      data: getMockDomainData(),
      source: getApiFallbackDataSource("Falha ao carregar API; usando mock"),
    };
  }
}

export function getInitialObservaDomainData(): ObservaRepositoryResult {
  return {
    data: getMockDomainData(),
    source: getActiveDataSource(),
  };
}
