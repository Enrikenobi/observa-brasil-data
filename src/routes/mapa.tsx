import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { DataFreshness, DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { BrazilMapPlaceholder } from "@/components/brazil-map-placeholder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getRegionalMetricValue, type GeoMetricKey } from "@/lib/analytics";
import { useRegionalAnalyticsData } from "@/hooks/use-observa-data";

export const Route = createFileRoute("/mapa")({
  head: () => ({
    meta: [
      { title: "Mapa Interativo — Observa Brasil" },
      {
        name: "description",
        content: "Visualização geográfica dos indicadores municipais por região.",
      },
    ],
  }),
  component: MapaPage,
});

const metricOptions = [
  { key: "score", label: "Score Municipal", suffix: "" },
  { key: "dependenciaFiscal", label: "Dependência Fiscal", suffix: "%" },
  { key: "autossuficiencia", label: "Autossuficiência", suffix: "%" },
  { key: "educacao", label: "Educação", suffix: "" },
  { key: "saude", label: "Saúde", suffix: "" },
  { key: "eficiencia", label: "Eficiência", suffix: "" },
  { key: "transparencia", label: "Transparência", suffix: "" },
  { key: "alertas", label: "Alertas", suffix: "" },
] as const satisfies ReadonlyArray<{ key: GeoMetricKey; label: string; suffix: string }>;

function MapaPage() {
  const [metric, setMetric] = useState<GeoMetricKey>("score");
  const [year, setYear] = useState("2025");
  const { data: regions, error, isLoading, retry, source } = useRegionalAnalyticsData();
  // Indicadores sem dado em nenhuma região (ex.: eficiência no snapshot real) saem da lista.
  const availableMetrics = metricOptions.filter((option) =>
    regions.some((region) => getRegionalMetricValue(region, option.key) !== null),
  );
  const selectedMetric =
    availableMetrics.find((item) => item.key === metric) ?? availableMetrics[0] ?? metricOptions[0];
  const metricValue = (region: (typeof regions)[number]) =>
    getRegionalMetricValue(region, selectedMetric.key) ?? 0;
  const values = Object.fromEntries(regions.map((region) => [region.regiao, metricValue(region)]));
  const sorted = [...regions].sort((a, b) => metricValue(b) - metricValue(a));
  const nationalAverage = Math.round(
    sorted.reduce((sum, region) => sum + metricValue(region), 0) / Math.max(sorted.length, 1),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Mapa Interativo"
        description="Distribuição regional dos indicadores analíticos. A futura versão usará malha municipal com Leaflet/GeoJSON."
      />

      <DataFreshness source={source} onRetry={retry} />

      {isLoading && <DataSkeleton rows={5} />}

      {error && (
        <ErrorState
          title="Falha ao carregar mapa"
          description="Nao foi possivel carregar os indicadores regionais."
        />
      )}

      {!isLoading && !error && regions.length === 0 && (
        <EmptyState
          title="Nenhuma região disponível"
          description="A base carregada nao retornou agregacoes regionais."
        />
      )}

      {!isLoading && !error && regions.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card className="p-3">
            <BrazilMapPlaceholder values={values} valueSuffix={selectedMetric.suffix} />
          </Card>

          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Indicador</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Select
                  value={selectedMetric.key}
                  onValueChange={(value) => setMetric(value as GeoMetricKey)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMetrics.map((option) => (
                      <SelectItem key={option.key} value={option.key}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={year} onValueChange={setYear}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2024">2024</SelectItem>
                    <SelectItem value="2023">2023</SelectItem>
                  </SelectContent>
                </Select>
                <div className="rounded-md bg-muted/40 p-3 text-sm">
                  <div className="text-xs text-muted-foreground">Média nacional regional</div>
                  <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-primary">
                    {nationalAverage}
                    {selectedMetric.suffix}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Resumo por região</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {sorted.map((region, index) => {
                  const value = metricValue(region);
                  const width =
                    selectedMetric.key === "alertas"
                      ? Math.min(100, value * 10)
                      : Math.min(100, value);
                  return (
                    <div key={region.regiao} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">{region.regiao}</span>
                        <div className="flex items-center gap-2">
                          {index === 0 && (
                            <Badge variant="secondary" className="text-[10px]">
                              top
                            </Badge>
                          )}
                          <span className="tabular-nums font-medium">
                            {value}
                            {selectedMetric.suffix}
                          </span>
                        </div>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {region.municipios} municípios monitorados · {region.alertas} alertas
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
