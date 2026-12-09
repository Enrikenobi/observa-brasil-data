import { Link, createFileRoute } from "@tanstack/react-router";
import { Building2, Wallet, Receipt, AlertTriangle, Download, Filter } from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  chartAxis,
  chartGrid,
  chartGridVertical,
  chartLegend,
  chartLine,
  chartLineCursor,
  chartTooltip,
  formatAxisNumber,
} from "@/components/charts/chart-theme";
import { BarList } from "@/components/charts/bar-list";

import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/kpi-card";
import { ChartCard } from "@/components/chart-card";
import { SectionHeading } from "@/components/section-heading";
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
import { formatBRL } from "@/lib/observa-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Visão Geral — Observa Brasil" },
      {
        name: "description",
        content: "Visão consolidada de receitas, despesas e alertas municipais.",
      },
    ],
  }),
  component: Dashboard,
});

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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Visão Geral"
        eyebrow="Exercício 2025 · municípios brasileiros"
        description="Panorama das finanças municipais: quanto se arrecada, onde se gasta e quais municípios merecem atenção."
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
          <SectionHeading
            title="Resumo dos dados"
            description="Números gerais do período analisado"
          />
          <div className="-mt-2 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard
              label="Municípios monitorados"
              value="5.570"
              delta={{ value: "+0,2%", positive: true }}
              icon={Building2}
              hint="cobertura nacional"
            />
            <KpiCard
              label="Receita total (R$ mi)"
              value={formatBRL(totalReceita)}
              delta={{ value: "+4,8%", positive: true }}
              icon={Wallet}
              hint="vs. período anterior"
            />
            <KpiCard
              label="Despesa total (R$ mi)"
              value={formatBRL(totalDespesa)}
              delta={{ value: "+6,1%", positive: false }}
              icon={Receipt}
              hint="vs. período anterior"
            />
            <KpiCard
              label="Alertas ativos"
              value={`${alertas.length}`}
              delta={{ value: `${criticalAlerts} críticos`, positive: false }}
              icon={AlertTriangle}
              hint="regras analíticas"
            />
          </div>

          <SectionHeading
            className="mt-4"
            title="Receitas e despesas"
            description="Como o dinheiro entra e para onde vai"
          />
          <div className="-mt-2 grid gap-4 lg:grid-cols-3">
            <ChartCard
              title="Receita vs Despesa"
              description="Série mensal consolidada (R$ milhões)"
              className="lg:col-span-2"
            >
              <div className="h-64 w-full md:h-72">
                <ResponsiveContainer>
                  <LineChart
                    data={serieReceitaDespesa}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    accessibilityLayer
                  >
                    <CartesianGrid {...chartGrid} />
                    <XAxis {...chartAxis} dataKey="mes" interval="preserveStartEnd" />
                    <YAxis {...chartAxis} width={44} tickFormatter={formatAxisNumber} />
                    <Tooltip
                      {...chartTooltip}
                      cursor={chartLineCursor}
                      formatter={(value) => `${formatBRL(Number(value))} mi`}
                    />
                    <Legend {...chartLegend} />
                    <Line {...chartLine} dataKey="receita" stroke="var(--chart-1)" name="Receita" />
                    <Line {...chartLine} dataKey="despesa" stroke="var(--chart-2)" name="Despesa" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Para onde vai o dinheiro"
              description="Composição da despesa por categoria, em % do total"
            >
              <BarList
                ariaLabel="Composição da despesa por categoria"
                items={composicaoDespesas.map((c) => ({ label: c.categoria, value: c.valor }))}
                format={(v) => `${v.toLocaleString("pt-BR")}%`}
              />
            </ChartCard>
          </div>

          <SectionHeading
            className="mt-4"
            title="Destaques e alertas"
            description="Quem arrecada mais por habitante e o que o monitoramento encontrou"
          />
          <div className="-mt-2 grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Top 10 — Receita per capita"
              description="Municípios com maior arrecadação por habitante"
            >
              <div className="h-80 w-full">
                <ResponsiveContainer>
                  <BarChart
                    data={topReceitaPerCapita}
                    layout="vertical"
                    margin={{ top: 0, right: 72, left: 0, bottom: 0 }}
                    accessibilityLayer
                  >
                    <CartesianGrid {...chartGridVertical} />
                    <XAxis {...chartAxis} type="number" hide />
                    <YAxis {...chartAxis} type="category" dataKey="nome" width={112} />
                    <Tooltip
                      {...chartTooltip}
                      formatter={(value) => [formatBRL(Number(value)), "Receita per capita"]}
                    />
                    <Bar
                      dataKey="receitaPerCapita"
                      name="Receita per capita"
                      fill="var(--chart-1)"
                      radius={[0, 4, 4, 0]}
                      barSize={16}
                    >
                      <LabelList
                        dataKey="receitaPerCapita"
                        position="right"
                        formatter={(v: number) => formatBRL(Number(v))}
                        fill="var(--foreground)"
                        fontSize={11}
                        fontWeight={700}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Últimos alertas"
              description="Eventos detectados pelo sistema de monitoramento"
              action={
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to="/alertas">Ver todos</Link>
                </Button>
              }
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Município</TableHead>
                    <TableHead className="hidden text-xs sm:table-cell">Título</TableHead>
                    <TableHead className="text-xs">Severidade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alertas.slice(0, 6).map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="text-sm font-medium">
                        {a.municipio}
                        <span className="ml-1 text-xs text-muted-foreground">/{a.uf}</span>
                        <span className="mt-0.5 block text-xs font-normal text-muted-foreground sm:hidden">
                          {a.title}
                        </span>
                      </TableCell>
                      <TableCell className="hidden max-w-[280px] truncate text-sm text-muted-foreground sm:table-cell">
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
