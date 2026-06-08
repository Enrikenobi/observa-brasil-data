import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Building2, CircleDollarSign, Landmark, ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartCard } from "@/components/chart-card";
import { DataFreshness, DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMunicipalFinanceData } from "@/hooks/use-observa-data";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getMunicipioAnalytics, getScoreLabel } from "@/lib/analytics";
import {
  formatBRL,
  formatNum,
  type ContratoMunicipal,
  type DespesaMunicipal,
  type Municipio,
  type ReceitaMunicipal,
} from "@/lib/observa-data";

export const Route = createFileRoute("/comparador")({
  head: () => ({
    meta: [
      { title: "Comparador — Observa Brasil" },
      {
        name: "description",
        content: "Compare indicadores fiscais e sociais entre municípios brasileiros.",
      },
    ],
  }),
  component: ComparadorPage,
});

const colors = ["oklch(0.28 0.08 255)", "oklch(0.62 0.14 200)", "oklch(0.78 0.12 160)"];

function MunicipioSelect({
  municipios,
  value,
  onChange,
}: {
  municipios: Municipio[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {municipios.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.nome} / {m.uf}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function buildComparisonColumn(
  municipio: Municipio,
  index: number,
  domain: {
    contratos: ContratoMunicipal[];
    despesas: DespesaMunicipal[];
    receitas: ReceitaMunicipal[];
  },
) {
  const receitas = domain.receitas.filter((receita) => receita.municipioId === municipio.id);
  const despesas = domain.despesas.filter((despesa) => despesa.municipioId === municipio.id);
  const contratos = domain.contratos.filter((contrato) => contrato.municipioId === municipio.id);
  const analytics = getMunicipioAnalytics(municipio, { receitas });
  const fpm = receitas.find((receita) => receita.origem === "FPM")?.valor ?? 0;
  const educacao = despesas.find((despesa) => despesa.funcao === "Educação")?.valor ?? 0;
  const saude = despesas.find((despesa) => despesa.funcao === "Saúde")?.valor ?? 0;
  const contratoTotal = contratos.reduce((sum, contrato) => sum + contrato.valor, 0);

  return {
    municipio,
    analytics,
    receitas,
    despesas,
    contratos,
    color: colors[index],
    fpm,
    educacao,
    saude,
    contratoTotal,
  };
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function ComparadorPage() {
  const [a, setA] = useState("0001");
  const [b, setB] = useState("0002");
  const [c, setC] = useState("0003");
  const { data, error, isLoading, retry, source } = useMunicipalFinanceData();
  const { contratosMunicipais, despesasMunicipais, municipios, receitasMunicipais } = data;

  const selected = useMemo(() => {
    return [a, b, c]
      .map((id) => municipios.find((m) => m.id === id))
      .filter((m): m is Municipio => Boolean(m))
      .map((municipio, index) =>
        buildComparisonColumn(municipio, index, {
          contratos: contratosMunicipais,
          despesas: despesasMunicipais,
          receitas: receitasMunicipais,
        }),
      );
  }, [a, b, c, contratosMunicipais, despesasMunicipais, municipios, receitasMunicipais]);

  const radarData = [
    {
      axis: "Score",
      A: selected[0]?.analytics.score ?? 0,
      B: selected[1]?.analytics.score ?? 0,
      C: selected[2]?.analytics.score ?? 0,
    },
    {
      axis: "Fiscal",
      A: selected[0]?.analytics.scoreBreakdown.gestaoFiscal ?? 0,
      B: selected[1]?.analytics.scoreBreakdown.gestaoFiscal ?? 0,
      C: selected[2]?.analytics.scoreBreakdown.gestaoFiscal ?? 0,
    },
    {
      axis: "Educação",
      A: selected[0]?.analytics.scoreBreakdown.educacao ?? 0,
      B: selected[1]?.analytics.scoreBreakdown.educacao ?? 0,
      C: selected[2]?.analytics.scoreBreakdown.educacao ?? 0,
    },
    {
      axis: "Saúde",
      A: selected[0]?.analytics.scoreBreakdown.saude ?? 0,
      B: selected[1]?.analytics.scoreBreakdown.saude ?? 0,
      C: selected[2]?.analytics.scoreBreakdown.saude ?? 0,
    },
    {
      axis: "Transparência",
      A: selected[0]?.municipio.transparencia ?? 0,
      B: selected[1]?.municipio.transparencia ?? 0,
      C: selected[2]?.municipio.transparencia ?? 0,
    },
  ];

  const barData = selected.map((col) => ({
    municipio: `${col.municipio.nome}/${col.municipio.uf}`,
    receita: col.municipio.receita,
    despesa: col.municipio.despesa,
    fpm: col.fpm,
  }));

  const rows = [
    { label: "UF", get: (col: (typeof selected)[number]) => col.municipio.uf },
    { label: "Região", get: (col: (typeof selected)[number]) => col.analytics.regiao },
    {
      label: "População",
      get: (col: (typeof selected)[number]) => formatNum(col.municipio.populacao),
    },
    { label: "Porte", get: (col: (typeof selected)[number]) => col.municipio.porte },
    {
      label: "Score",
      get: (col: (typeof selected)[number]) =>
        `${col.analytics.score} · ${getScoreLabel(col.analytics.score)}`,
    },
    {
      label: "Dependência fiscal",
      get: (col: (typeof selected)[number]) =>
        `${formatPercent(col.analytics.dependenciaFiscal)} · ${col.analytics.dependenciaFiscalLabel}`,
    },
    {
      label: "Autossuficiência",
      get: (col: (typeof selected)[number]) =>
        `${formatPercent(col.analytics.autossuficiencia)} · ${col.analytics.autossuficienciaLabel}`,
    },
    {
      label: "Receita total",
      get: (col: (typeof selected)[number]) => formatBRL(col.municipio.receita),
    },
    {
      label: "Despesa total",
      get: (col: (typeof selected)[number]) => formatBRL(col.municipio.despesa),
    },
    { label: "FPM", get: (col: (typeof selected)[number]) => formatBRL(col.fpm) },
    { label: "Educação", get: (col: (typeof selected)[number]) => formatBRL(col.educacao) },
    { label: "Saúde", get: (col: (typeof selected)[number]) => formatBRL(col.saude) },
    { label: "Contratos", get: (col: (typeof selected)[number]) => formatBRL(col.contratoTotal) },
    { label: "Alertas", get: (col: (typeof selected)[number]) => col.analytics.alerts.length },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Comparador"
        description="Compare municípios por score, finanças, resultados sociais, alertas e contratos."
      />

      <DataFreshness source={source} onRetry={retry} />

      {isLoading && <DataSkeleton rows={6} />}

      {error && (
        <ErrorState
          title="Falha ao carregar comparador"
          description="Nao foi possivel carregar os municipios para comparacao."
        />
      )}

      {!isLoading && !error && municipios.length === 0 && (
        <EmptyState
          title="Nenhum município disponível"
          description="A base carregada nao retornou municipios para comparar."
        />
      )}

      {!isLoading && !error && municipios.length > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <MunicipioSelect municipios={municipios} value={a} onChange={setA} />
            <MunicipioSelect municipios={municipios} value={b} onChange={setB} />
            <MunicipioSelect municipios={municipios} value={c} onChange={setC} />
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {selected.map((col) => (
              <Card key={col.municipio.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display text-lg font-semibold">
                      {col.municipio.nome}
                      <span className="ml-1 text-xs text-muted-foreground">
                        /{col.municipio.uf}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {col.analytics.regiao} · {col.municipio.porte}
                    </div>
                  </div>
                  <Badge variant="secondary" className="tabular-nums">
                    {col.analytics.score}
                  </Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <KpiCard
                    label="Dependência"
                    value={formatPercent(col.analytics.dependenciaFiscal)}
                    hint={col.analytics.dependenciaFiscalLabel}
                    icon={Landmark}
                  />
                  <KpiCard
                    label="Autossuf."
                    value={formatPercent(col.analytics.autossuficiencia)}
                    hint={col.analytics.autossuficienciaLabel}
                    icon={CircleDollarSign}
                  />
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Score Municipal</span>
                    <span className="font-medium tabular-nums">{col.analytics.score}</span>
                  </div>
                  <Progress value={col.analytics.score} />
                </div>
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link to="/municipios/$id" params={{ id: col.municipio.id }}>
                    Abrir perfil
                  </Link>
                </Button>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Indicador</TableHead>
                      {selected.map((col) => (
                        <TableHead key={col.municipio.id} className="text-xs">
                          <span className="block font-display text-sm" style={{ color: col.color }}>
                            {col.municipio.nome}
                          </span>
                          <span className="text-[10px] font-normal text-muted-foreground">
                            /{col.municipio.uf}
                          </span>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.label}>
                        <TableCell className="text-xs text-muted-foreground">{row.label}</TableCell>
                        {selected.map((col) => (
                          <TableCell key={col.municipio.id} className="font-medium tabular-nums">
                            {row.get(col)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Radar analítico</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-80 w-full">
                  <ResponsiveContainer>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="oklch(0.91 0.01 240)" />
                      <PolarAngleAxis
                        dataKey="axis"
                        tick={{ fontSize: 11, fill: "oklch(0.52 0.02 250)" }}
                      />
                      <PolarRadiusAxis tick={{ fontSize: 10 }} angle={90} domain={[0, 100]} />
                      <Radar
                        name={selected[0]?.municipio.nome ?? "A"}
                        dataKey="A"
                        stroke={colors[0]}
                        fill={colors[0]}
                        fillOpacity={0.25}
                      />
                      <Radar
                        name={selected[1]?.municipio.nome ?? "B"}
                        dataKey="B"
                        stroke={colors[1]}
                        fill={colors[1]}
                        fillOpacity={0.2}
                      />
                      <Radar
                        name={selected[2]?.municipio.nome ?? "C"}
                        dataKey="C"
                        stroke={colors[2]}
                        fill={colors[2]}
                        fillOpacity={0.2}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid oklch(0.91 0.01 240)",
                          fontSize: 12,
                        }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <ChartCard
            title="Receita, despesa e FPM"
            description="Comparação fiscal direta entre municípios selecionados"
          >
            <div className="h-80 w-full">
              <ResponsiveContainer>
                <BarChart data={barData} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                  <XAxis dataKey="municipio" stroke="oklch(0.52 0.02 250)" fontSize={11} />
                  <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                  <Tooltip
                    formatter={(value) => formatBRL(Number(value))}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid oklch(0.91 0.01 240)",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="receita"
                    name="Receita"
                    fill="oklch(0.5 0.13 230)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="despesa"
                    name="Despesa"
                    fill="oklch(0.28 0.08 255)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar dataKey="fpm" name="FPM" fill="oklch(0.78 0.12 160)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Alertas comparados"
            description="Principais eventos gerados pelo motor analítico para cada município"
          >
            <div className="grid gap-3 md:grid-cols-3">
              {selected.map((col) => (
                <Card key={col.municipio.id} className="p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="font-display text-sm font-semibold">{col.municipio.nome}</div>
                    <Badge variant="secondary">{col.analytics.alerts.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {col.analytics.alerts.slice(0, 3).map((alert) => (
                      <div key={alert.id} className="rounded-md border border-border p-2">
                        <div className="mb-1 flex items-center gap-2">
                          <SeverityBadge level={alert.level} />
                          <span className="text-[10px] text-muted-foreground">{alert.source}</span>
                        </div>
                        <div className="text-sm font-medium">{alert.title}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {alert.description}
                        </div>
                      </div>
                    ))}
                    {col.analytics.alerts.length === 0 && (
                      <div className="flex items-center gap-2 rounded-md border border-border p-3 text-sm text-muted-foreground">
                        <ShieldCheck className="h-4 w-4 text-[color:oklch(0.42_0.15_155)]" />
                        Nenhum alerta ativo.
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </ChartCard>

          <ChartCard
            title="Contratos e concentração"
            description="Volume contratado e quantidade de contratos vinculados"
          >
            <div className="grid gap-3 md:grid-cols-3">
              {selected.map((col) => (
                <Card key={col.municipio.id} className="p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-primary" />
                    <div className="font-display text-sm font-semibold">{col.municipio.nome}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <div className="text-xs text-muted-foreground">Total contratado</div>
                      <div className="font-medium tabular-nums">{formatBRL(col.contratoTotal)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Contratos</div>
                      <div className="font-medium tabular-nums">{col.contratos.length}</div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {col.contratos.slice(0, 2).map((contrato) => (
                      <div key={contrato.id} className="rounded-md bg-muted/40 p-2 text-xs">
                        <div className="font-medium line-clamp-1">{contrato.fornecedor}</div>
                        <div className="text-muted-foreground line-clamp-1">{contrato.objeto}</div>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="tabular-nums">{formatBRL(contrato.valor)}</span>
                          <span>{contrato.riscoConcentracao}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
