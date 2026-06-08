import type { ApiDomainData } from "@/lib/api/adapters";
import { observaApi } from "@/lib/api/client";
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
    municipios,
    receitasMunicipais: byMunicipio(getMunicipioReceitas),
    relatorios,
    serieReceitaDespesa,
    seriesHistoricasMunicipais: byMunicipio(getMunicipioSerieHistorica),
  };
}

function latestSourceDate(data: ApiDomainData) {
  const dates = data.fontesDados
    .map((fonte) => fonte.ultimaAtualizacao)
    .filter((date) => !Number.isNaN(new Date(date).getTime()))
    .sort((a, b) => b.localeCompare(a));

  return dates[0] ?? mockDataSource.updatedAt;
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

  if (requestedMode === "mock") {
    return {
      data: getMockDomainData(),
      source: getActiveDataSource(),
    };
  }

  if (!getObservaApiBaseUrl()) {
    return {
      data: getMockDomainData(),
      source: getApiFallbackDataSource("API selecionada sem URL; usando mock"),
    };
  }

  try {
    const data = await loadApiSnapshot();
    return {
      data,
      source: getApiDataSource(latestSourceDate(data)),
    };
  } catch {
    snapshotPromise = null;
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
