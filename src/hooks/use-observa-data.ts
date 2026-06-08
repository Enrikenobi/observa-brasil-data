import { useMemo } from "react";

import {
  getGlobalAnalyticAlerts,
  getMunicipioAnalytics,
  getRegionalAnalytics,
} from "@/lib/analytics";
import { getActiveDataSource, type ObservaDataSourceInfo } from "@/lib/data-source";
import {
  composicaoDespesas,
  filterMunicipios,
  getContratosMunicipais,
  getMunicipioContratos,
  getMunicipioDespesas,
  getMunicipioIndicadores,
  getMunicipioReceitas,
  getMunicipioSerieHistorica,
  municipios,
  serieReceitaDespesa,
} from "@/lib/observa-data";
import { getAnalyticReports } from "@/lib/reports";

type DataState<T> = {
  data: T;
  error: Error | null;
  isLoading: boolean;
  source: ObservaDataSourceInfo;
  updatedAt: string;
};

function localState<T>(data: T): DataState<T> {
  const source = getActiveDataSource();

  return {
    data,
    error: null,
    isLoading: false,
    source,
    updatedAt: source.updatedAt,
  };
}

export function useMunicipiosData() {
  return useMemo(() => localState(municipios), []);
}

export function useMunicipiosIndexData({
  query,
  uf,
  porte,
}: {
  query: string;
  uf: string;
  porte: string;
}) {
  return useMemo(() => {
    const ufs = Array.from(new Set(municipios.map((municipio) => municipio.uf))).sort();
    return localState({
      filtered: filterMunicipios({ query, uf, porte }),
      municipios,
      ufs,
    });
  }, [query, uf, porte]);
}

export function useMunicipioProfileData(id: string) {
  return useMemo(() => {
    const municipio = municipios.find((item) => item.id === id) ?? null;

    if (!municipio) {
      return localState({
        analytics: null,
        contratos: [],
        despesas: [],
        indicadores: [],
        municipio,
        receitas: [],
        serieHistorica: [],
      });
    }

    return localState({
      analytics: getMunicipioAnalytics(municipio),
      contratos: getMunicipioContratos(municipio.id),
      despesas: getMunicipioDespesas(municipio.id),
      indicadores: getMunicipioIndicadores(municipio.id),
      municipio,
      receitas: getMunicipioReceitas(municipio.id),
      serieHistorica: getMunicipioSerieHistorica(municipio.id),
    });
  }, [id]);
}

export function useDashboardData() {
  return useMemo(() => {
    const alertas = getGlobalAnalyticAlerts(municipios);
    const totalReceita = municipios.reduce((sum, municipio) => sum + municipio.receita, 0);
    const totalDespesa = municipios.reduce((sum, municipio) => sum + municipio.despesa, 0);
    const topReceitaPerCapita = [...municipios]
      .sort((a, b) => b.receitaPerCapita - a.receitaPerCapita)
      .slice(0, 10);

    return localState({
      alertas,
      composicaoDespesas,
      municipios,
      serieReceitaDespesa,
      topReceitaPerCapita,
      totalDespesa,
      totalReceita,
    });
  }, []);
}

export function useAlertsData() {
  return useMemo(() => localState(getGlobalAnalyticAlerts(municipios)), []);
}

export function useRegionalAnalyticsData() {
  return useMemo(() => localState(getRegionalAnalytics(municipios)), []);
}

export function useReportsData() {
  return useMemo(() => localState(getAnalyticReports()), []);
}

export function useContratosData() {
  return useMemo(
    () =>
      localState({
        contratos: getContratosMunicipais(),
        municipios,
      }),
    [],
  );
}
