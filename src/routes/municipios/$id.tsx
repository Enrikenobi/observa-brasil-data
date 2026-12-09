import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Building2,
  CircleDollarSign,
  HeartPulse,
  Landmark,
  LineChart,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartCard } from "@/components/chart-card";
import { DataFreshness, DataSkeleton, ErrorState } from "@/components/data-state";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMunicipioProfileData } from "@/hooks/use-observa-data";
import { getScoreLabel } from "@/lib/analytics";
import { formatBRL, formatDateBR, formatNum, municipios } from "@/lib/observa-data";

export const Route = createFileRoute("/municipios/$id")({
  head: ({ params }) => {
    const municipio = municipios.find((m) => m.id === params.id);
    return {
      meta: [
        { title: municipio ? `${municipio.nome} — Observa Brasil` : "Município — Observa Brasil" },
        {
          name: "description",
          content: municipio
            ? `Perfil analítico de ${municipio.nome}/${municipio.uf}, com indicadores fiscais, sociais, score e alertas.`
            : "Perfil analítico municipal.",
        },
      ],
    };
  },
  component: MunicipioProfilePage,
});

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium tabular-nums">{value}</span>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="tabular-nums text-foreground">{Math.round(value)}</span>
      </div>
      <Progress value={value} />
    </div>
  );
}

function MunicipioProfilePage() {
  const { id } = Route.useParams();
  const { data, error, isLoading, retry, source } = useMunicipioProfileData(id);
  const { analytics, contratos, despesas, indicadores, municipio, receitas, serieHistorica } = data;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Carregando município" description="Preparando o perfil analítico." />
        <DataSkeleton rows={8} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Falha ao carregar município"
          description="Nao foi possivel preparar o perfil analitico solicitado."
        />
        <ErrorState
          title="Falha ao carregar perfil"
          description="Tente novamente ou volte para a lista de municipios."
        />
      </div>
    );
  }

  if (!municipio || !analytics) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Município não encontrado"
          description="O identificador informado não existe na base carregada."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/municipios">
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const scoreLabel = getScoreLabel(analytics.score);
  const receitaPropriaPct = Math.round(analytics.autossuficiencia * 100);
  const dependenciaPct = Math.round(analytics.dependenciaFiscal * 100);
  const chartColors = [
    "oklch(0.28 0.08 255)",
    "oklch(0.5 0.13 230)",
    "oklch(0.62 0.14 200)",
    "oklch(0.72 0.13 230)",
    "oklch(0.78 0.12 160)",
    "oklch(0.55 0.18 30)",
    "oklch(0.65 0.15 145)",
    "oklch(0.7 0.18 300)",
    "oklch(0.6 0.04 240)",
  ];

  const financialRows = [
    { label: "Receita total", value: formatBRL(municipio.receita) },
    { label: "Receita per capita", value: formatBRL(municipio.receitaPerCapita) },
    { label: "Despesa total", value: formatBRL(municipio.despesa) },
    { label: "Despesa per capita", value: formatBRL(analytics.despesaPerCapita) },
    {
      label: municipio.codigoIbge ? "Receita própria (R$ mi)" : "Receita própria estimada",
      value: formatBRL(analytics.receitaPropria),
    },
    {
      label: municipio.codigoIbge ? "Transferências (R$ mi)" : "Transferências estimadas",
      value: formatBRL(analytics.transferencias),
    },
    {
      label: municipio.codigoIbge ? "FPM (R$ mi)" : "FPM estimado",
      value: formatBRL(analytics.fpm),
    },
  ];

  const socialRows = indicadores
    .filter((indicador) => ["Educação", "Saúde", "Economia"].includes(indicador.categoria))
    .slice(0, 4)
    .map((indicador) => ({
      label: indicador.nome,
      value: `${indicador.valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${indicador.unidade}`,
    }));

  const receitaChartData = receitas.map((receita) => ({
    nome: receita.origem,
    valor: receita.valor,
  }));
  const despesaChartData = despesas.map((despesa) => ({
    nome: despesa.funcao,
    valor: despesa.valor,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={municipio.nome}
        description={`${municipio.uf} · ${analytics.regiao} · Perfil analítico municipal com score, finanças, indicadores sociais e alertas.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/municipios">
              <ArrowLeft className="h-3.5 w-3.5" />
              Municípios
            </Link>
          </Button>
        }
      />

      <DataFreshness source={source} onRetry={retry} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Score Municipal"
          value={`${analytics.score}`}
          hint={scoreLabel}
          icon={Trophy}
        />
        <KpiCard
          label="Dependência fiscal"
          value={`${dependenciaPct}%`}
          hint={analytics.dependenciaFiscalLabel}
          icon={Landmark}
        />
        <KpiCard
          label="Autossuficiência"
          value={`${receitaPropriaPct}%`}
          hint={analytics.autossuficienciaLabel}
          icon={CircleDollarSign}
        />
        <KpiCard
          label="Alertas analíticos"
          value={`${analytics.alerts.length}`}
          hint="regras ativas"
          icon={ShieldAlert}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-5">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Building2 className="h-4 w-4 text-primary" />
                Dados gerais
              </div>
              <MetricRow label="Município" value={`${municipio.nome}/${municipio.uf}`} />
              <MetricRow label="Região" value={analytics.regiao} />
              <MetricRow label="População" value={formatNum(municipio.populacao)} />
              <MetricRow label="Porte" value={municipio.porte} />
              <MetricRow
                label={municipio.pibAno ? `PIB (IBGE ${municipio.pibAno}, R$ mi)` : "PIB estimado"}
                value={formatBRL(analytics.pib)}
              />
              <MetricRow label="PIB per capita" value={formatBRL(analytics.pibPerCapita)} />
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <LineChart className="h-4 w-4 text-primary" />
                Indicadores financeiros
              </div>
              {financialRows.map((row) => (
                <MetricRow key={row.label} label={row.label} value={row.value} />
              ))}
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <HeartPulse className="h-4 w-4 text-primary" />
                Indicadores sociais
              </div>
              {socialRows.map((row) => (
                <MetricRow key={row.label} label={row.label} value={row.value} />
              ))}
              <MetricRow
                label={municipio.codigoIbge ? "Pontualidade SICONFI" : "Transparência"}
                value={
                  municipio.transparencia === null ? "Sem dado" : `${municipio.transparencia}/100`
                }
              />
              <MetricRow
                label="Eficiência"
                value={municipio.eficiencia === null ? "Sem dado" : `${municipio.eficiencia}/100`}
              />
            </div>
          </div>
        </Card>

        <ChartCard
          title="Composição do score"
          description="Peso inicial: educação, saúde, gestão fiscal, infraestrutura e transparência"
        >
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="font-display text-5xl font-semibold tabular-nums text-primary">
                  {analytics.score}
                </div>
                <div className="text-sm text-muted-foreground">{scoreLabel}</div>
              </div>
              <SeverityBadge
                level={
                  analytics.score < 50 ? "Crítico" : analytics.score < 65 ? "Atenção" : "Saudável"
                }
              />
            </div>
            <ScoreBar label="Educação" value={analytics.scoreBreakdown.educacao} />
            <ScoreBar label="Saúde" value={analytics.scoreBreakdown.saude} />
            <ScoreBar label="Gestão fiscal" value={analytics.scoreBreakdown.gestaoFiscal} />
            <ScoreBar label="Infraestrutura" value={analytics.scoreBreakdown.infraestrutura} />
            <ScoreBar label="Transparência" value={analytics.scoreBreakdown.transparencia} />
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="Alertas analíticos"
        description="Eventos gerados por regras iniciais do motor analítico"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Severidade</TableHead>
              <TableHead className="text-xs">Alerta</TableHead>
              <TableHead className="text-xs">Fonte</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analytics.alerts.map((alert) => (
              <TableRow key={alert.id}>
                <TableCell>
                  <SeverityBadge level={alert.level} />
                </TableCell>
                <TableCell>
                  <div className="font-medium">{alert.title}</div>
                  <div className="text-xs text-muted-foreground">{alert.description}</div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{alert.source}</TableCell>
              </TableRow>
            ))}
            {analytics.alerts.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum alerta analítico gerado para este município.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Composição das receitas"
          description="Origens da receita municipal no exercício de 2025"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer>
              <BarChart
                data={receitaChartData}
                margin={{ top: 5, right: 12, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                <XAxis
                  dataKey="nome"
                  stroke="oklch(0.52 0.02 250)"
                  fontSize={11}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={70}
                />
                <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <Tooltip
                  formatter={(value) => formatBRL(Number(value))}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid oklch(0.91 0.01 240)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="valor" radius={[4, 4, 0, 0]}>
                  {receitaChartData.map((_, index) => (
                    <Cell key={index} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Composição das despesas"
          description="Funções de despesa municipal no exercício de 2025"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={despesaChartData}
                  dataKey="valor"
                  nameKey="nome"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                >
                  {despesaChartData.map((_, index) => (
                    <Cell key={index} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatBRL(Number(value))}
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

      <ChartCard
        title="Histórico fiscal municipal"
        description="Série sintética por exercício para preparar o contrato da API"
      >
        <div className="h-80 w-full">
          <ResponsiveContainer>
            <RechartsLineChart
              data={serieHistorica}
              margin={{ top: 5, right: 12, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
              <XAxis dataKey="exercicio" stroke="oklch(0.52 0.02 250)" fontSize={11} />
              <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
              <Tooltip
                formatter={(value, name) =>
                  name === "score" ? Number(value).toFixed(0) : formatBRL(Number(value))
                }
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid oklch(0.91 0.01 240)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="receita"
                name="Receita"
                stroke="oklch(0.5 0.13 230)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="despesa"
                name="Despesa"
                stroke="oklch(0.28 0.08 255)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="fpm"
                name="FPM"
                stroke="oklch(0.78 0.12 160)"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 2 }}
              />
            </RechartsLineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        title="Contratos vinculados"
        description="Principais contratos do município e risco preliminar de concentração"
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Fornecedor / Objeto</TableHead>
                <TableHead className="text-xs">Categoria</TableHead>
                <TableHead className="text-xs text-right">Valor</TableHead>
                <TableHead className="text-xs">Vigência</TableHead>
                <TableHead className="text-xs">Risco</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contratos.map((contrato) => (
                <TableRow key={contrato.id}>
                  <TableCell>
                    <div className="font-medium">{contrato.fornecedor}</div>
                    <div className="text-xs text-muted-foreground">{contrato.objeto}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">
                      {contrato.categoria}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatBRL(contrato.valor)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDateBR(contrato.inicio)} → {formatDateBR(contrato.fim)}
                  </TableCell>
                  <TableCell>
                    <SeverityBadge
                      level={
                        contrato.riscoConcentracao === "Alto"
                          ? "Crítico"
                          : contrato.riscoConcentracao === "Médio"
                            ? "Atenção"
                            : "Saudável"
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
              {contratos.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    Nenhum contrato vinculado a este município.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </ChartCard>
    </div>
  );
}
