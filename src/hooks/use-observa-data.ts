import { useMemo } from "react";

import {
  getGlobalAnalyticAlerts,
  getRegionalAnalytics,
} from "@/lib/analytics";
import {
  composicaoDespesas,
  dataSource,
  municipios,
  serieReceitaDespesa,
} from "@/lib/observa-data";
import { getAnalyticReports } from "@/lib/reports";

type DataState<T> = {
  data: T;
  error: Error | null;
  isLoading: boolean;
  source: typeof dataSource;
  updatedAt: string;
};

function localState<T>(data: T): DataState<T> {
  return {
    data,
    error: null,
    isLoading: false,
    source: dataSource,
    updatedAt: dataSource.updatedAt,
  };
}

export function useMunicipiosData() {
  return useMemo(() => localState(municipios), []);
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
