import {
  alertas,
  composicaoDespesas,
  composicaoReceitas,
  contratos,
  fpmSerie,
  indicadoresSocio,
  municipios,
  relatorios,
  serieReceitaDespesa,
  type Alerta,
  type Contrato,
  type Municipio,
} from "@/data/mock";
import { formatBRL, formatDateBR, formatNum, normalizeSearch } from "@/lib/format";

export type {
  Alerta,
  Contrato,
  Municipio,
};

export {
  alertas,
  composicaoDespesas,
  composicaoReceitas,
  contratos,
  fpmSerie,
  formatBRL,
  formatDateBR,
  formatNum,
  indicadoresSocio,
  municipios,
  normalizeSearch,
  relatorios,
  serieReceitaDespesa,
};

export const dataSource = {
  kind: "mock",
  label: "Dados fictícios para demonstração",
  updatedAt: "2026-06-02",
} as const;

export const municipioRankingMetrics = [
  { key: "transparencia", label: "Transparência", unit: "score" },
  { key: "eficiencia", label: "Eficiência Fiscal", unit: "score" },
  { key: "idh", label: "IDH", unit: "decimal" },
  { key: "receitaPerCapita", label: "Receita per capita", unit: "currency" },
] as const satisfies ReadonlyArray<{
  key: keyof Pick<Municipio, "transparencia" | "eficiencia" | "idh" | "receitaPerCapita">;
  label: string;
  unit: "score" | "decimal" | "currency";
}>;

export type MunicipioRankingMetric = (typeof municipioRankingMetrics)[number];
export type MunicipioRankingMetricKey = MunicipioRankingMetric["key"];

export function compareMunicipioMetric(metric: MunicipioRankingMetricKey) {
  return (a: Municipio, b: Municipio) => b[metric] - a[metric];
}

export function formatMunicipioMetric(municipio: Municipio, metric: MunicipioRankingMetricKey) {
  const value = municipio[metric];
  if (metric === "idh") return value.toFixed(3);
  if (metric === "receitaPerCapita") return `R$ ${formatNum(value)}`;
  return String(value);
}

export function filterMunicipios(params: {
  query?: string;
  uf?: string;
  porte?: string;
}) {
  const query = normalizeSearch(params.query ?? "");

  return municipios.filter((municipio) => {
    if (params.uf && params.uf !== "todas" && municipio.uf !== params.uf) return false;
    if (params.porte && params.porte !== "todos" && municipio.porte !== params.porte) return false;
    if (query && !normalizeSearch(municipio.nome).includes(query)) return false;
    return true;
  });
}

export function searchContratos(query: string) {
  const normalized = normalizeSearch(query);
  if (!normalized) return contratos;

  return contratos.filter((contrato) => {
    const haystack = [
      contrato.fornecedor,
      contrato.objeto,
      contrato.municipio,
      contrato.uf,
      contrato.modalidade,
      contrato.id,
    ].map(normalizeSearch);

    return haystack.some((value) => value.includes(normalized));
  });
}
