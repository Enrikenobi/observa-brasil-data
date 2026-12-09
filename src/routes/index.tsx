import { createFileRoute } from "@tanstack/react-router";
import { Building2, Wallet, Receipt, AlertTriangle, Download, Filter } from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/kpi-card";
import { ChartCard } from "@/components/chart-card";
import { SeverityBadge } from "@/components/severity-badge";
import { DataFreshness, DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDashboardData } from "@/hooks/use-observa-data";
import { formatBRL, formatNum } from "@/lib/observa-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Observa Brasil" },
      {
        name: "description",
        content: "Visão consolidada de receitas, despesas e alertas municipais.",
      },
    ],
  }),
  component: Dashboard,
});

const PIE_COLORS = [
  "oklch(0.28 0.08 255)",
  "oklch(0.5 0.13 230)",
  "oklch(0.72 0.13 230)",
  "oklch(0.62 0.14 200)",
  "oklch(0.78 0.12 160)",
  "oklch(0.7 0.04 240)",
];

function Dashboard() {
  const { data, error, isLoading, retry, source } = useDashboardData();
  const {
    alertas,
    composicaoDespesas,
    municipios,
    serieReceitaDespesa,
    topReceitaPerCapita,
    totalDespesa,
    totalReceita,
  } = data;
  const criticalAlerts = alertas.filter((a) => a.level === "Crítico").length;
  // Variação entre os dois últimos pontos da série (anos no snapshot real).
  const [previousPoint, lastPoint] = serieReceitaDespesa.slice(-2);
  const growth = (key: "receita" | "despesa") => {
    if (!previousPoint || !lastPoint || !previousPoint[key]) return undefined;
    const pct = (lastPoint[key] / previousPoint[key] - 1) * 100;
    return `${pct >= 0 ? "+" : ""}${pct.toFixed(1).replace(".", ",")}%`;
  };
  const receitaGrowth = growth("receita");
  const despesaGrowth = growth("despesa");
  const isPublicData = Boolean(municipios[0]?.codigoIbge);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Indicadores agregados de gestão fiscal e desempenho municipal no Brasil."
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
              <Filter className="h-3.5 w-3.5" />
              Filtros
            </Button>
            <Button size="sm" className="h-9 gap-1.5 text-xs">
              <Download className="h-3.5 w-3.5" />
              Exportar
            </Button>
          </>
        }
      />

      <DataFreshness source={source} onRetry={retry} />

      {isLoading && <DataSkeleton rows={6} />}

      {error && (
        <ErrorState
          title="Falha ao carregar dashboard"
          description="Nao foi possivel carregar os indicadores consolidados."
        />
      )}

      {!isLoading && !error && municipios.length === 0 && (
        <EmptyState
          title="Nenhum município disponível"
          description="A base carregada nao retornou municipios para compor o dashboard."
        />
      )}

      {!isLoading && !error && municipios.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Municípios monitorados"
              value={isPublicData ? formatNum(municipios.length) : "5.570"}
              delta={isPublicData ? undefined : { value: "+0,2%", positive: true }}
              icon={Building2}
              hint={isPublicData ? "capitais e cidades-polo" : "cobertura nacional"}
            />
            <KpiCard
              label="Receita total (R$ mi)"
              value={formatBRL(totalReceita)}
              delta={receitaGrowth ? { value: receitaGrowth, positive: true } : undefined}
              icon={Wallet}
              hint={lastPoint ? `${lastPoint.mes} vs. período anterior` : undefined}
            />
            <KpiCard
              label="Despesa total (R$ mi)"
              value={formatBRL(totalDespesa)}
              delta={despesaGrowth ? { value: despesaGrowth, positive: false } : undefined}
              icon={Receipt}
              hint={lastPoint ? `${lastPoint.mes} vs. período anterior` : undefined}
            />
            <KpiCard
              label="Alertas ativos"
              value={`${alertas.length}`}
              delta={{ value: `${criticalAlerts} críticos`, positive: false }}
              icon={AlertTriangle}
              hint="regras analíticas"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard
              title="Receita vs Despesa"
              description="Série consolidada dos municípios monitorados (R$ milhões)"
              className="lg:col-span-2"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer>
                  <AreaChart
                    data={serieReceitaDespesa}
                    margin={{ top: 5, right: 12, left: -10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="rec" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="oklch(0.72 0.13 230)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="oklch(0.72 0.13 230)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="des" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="oklch(0.28 0.08 255)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="oklch(0.28 0.08 255)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                    <XAxis dataKey="mes" stroke="oklch(0.52 0.02 250)" fontSize={11} />
                    <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid oklch(0.91 0.01 240)",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="receita"
                      stroke="oklch(0.5 0.13 230)"
                      strokeWidth={2}
                      fill="url(#rec)"
                      name="Receita"
                    />
                    <Area
                      type="monotone"
                      dataKey="despesa"
                      stroke="oklch(0.28 0.08 255)"
                      strokeWidth={2}
                      fill="url(#des)"
                      name="Despesa"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Composição de despesas" description="Por categoria (%)">
              <div className="h-72 w-full">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={composicaoDespesas}
                      dataKey="valor"
                      nameKey="categoria"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {composicaoDespesas.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid oklch(0.91 0.01 240)",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Top 10 — Receita per capita"
              description="Municípios com maior arrecadação por habitante"
            >
              <div className="h-80 w-full">
                <ResponsiveContainer>
                  <BarChart
                    data={topReceitaPerCapita}
                    layout="vertical"
                    margin={{ top: 5, right: 12, left: 60, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="oklch(0.92 0.01 240)"
                      horizontal={false}
                    />
                    <XAxis type="number" stroke="oklch(0.52 0.02 250)" fontSize={11} />
                    <YAxis
                      type="category"
                      dataKey="nome"
                      stroke="oklch(0.52 0.02 250)"
                      fontSize={11}
                      width={120}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid oklch(0.91 0.01 240)",
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="receitaPerCapita"
                      fill="oklch(0.5 0.13 230)"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Últimos alertas"
              description="Eventos detectados pelo sistema de monitoramento"
              action={
                <Button variant="ghost" size="sm" className="text-xs">
                  Ver todos
                </Button>
              }
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Município</TableHead>
                    <TableHead className="text-xs">Título</TableHead>
                    <TableHead className="text-xs">Severidade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alertas.slice(0, 6).map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-sm font-medium">
                        {a.municipio}
                        <span className="ml-1 text-xs text-muted-foreground">/{a.uf}</span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground line-clamp-1 max-w-[280px]">
                        {a.title}
                      </TableCell>
                      <TableCell>
                        <SeverityBadge level={a.level} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
