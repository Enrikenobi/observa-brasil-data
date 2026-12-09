import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, GraduationCap, HeartPulse, Landmark, Receipt, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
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
import { Card } from "@/components/ui/card";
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
  formatBRL,
  type DespesaFuncao,
  type DespesaMunicipal,
  type Municipio,
  type SerieHistoricaMunicipal,
} from "@/lib/observa-data";

export const Route = createFileRoute("/despesas")({
  head: () => ({
    meta: [
      { title: "Despesas — Observa Brasil" },
      {
        name: "description",
        content: "Análise das despesas municipais por função, pressão fiscal e evolução temporal.",
      },
    ],
  }),
  component: DespesasPage,
});

const colors = [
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
const socialFunctions: DespesaFuncao[] = ["Educação", "Saúde", "Assistência Social"];

function aggregateDespesas(items: DespesaMunicipal[]) {
  const map = new Map<DespesaFuncao, number>();
  items.forEach((item) => map.set(item.funcao, (map.get(item.funcao) ?? 0) + item.valor));
  return Array.from(map.entries())
    .map(([funcao, valor]) => ({ funcao, valor }))
    .sort((a, b) => b.valor - a.valor);
}

function getDespesasForScope(municipioId: string, despesas: DespesaMunicipal[]) {
  if (municipioId === "todos") {
    return despesas;
  }
  return despesas.filter((despesa) => despesa.municipioId === municipioId);
}

function getHistoricoForScope(
  municipioId: string,
  municipios: Municipio[],
  series: SerieHistoricaMunicipal[],
) {
  if (municipioId !== "todos") {
    return series.filter((row) => row.municipioId === municipioId);
  }

  const byYear = new Map<
    number,
    { exercicio: number; receita: number; despesa: number; score: number }
  >();
  series.forEach((row) => {
    const current = byYear.get(row.exercicio) ?? {
      exercicio: row.exercicio,
      receita: 0,
      despesa: 0,
      score: 0,
    };
    current.receita += row.receita;
    current.despesa += row.despesa;
    current.score += row.score ?? 0;
    byYear.set(row.exercicio, current);
  });

  return Array.from(byYear.values())
    .map((row) => ({ ...row, score: Math.round(row.score / municipios.length) }))
    .sort((a, b) => a.exercicio - b.exercicio);
}

function DespesasPage() {
  const [municipioId, setMunicipioId] = useState("todos");
  const { data, error, isLoading, retry, source } = useMunicipalFinanceData();
  const { despesasMunicipais, municipios, seriesHistoricasMunicipais } = data;
  const selectedMunicipio = municipios.find((municipio) => municipio.id === municipioId);
  const despesas = useMemo(
    () => aggregateDespesas(getDespesasForScope(municipioId, despesasMunicipais)),
    [despesasMunicipais, municipioId],
  );
  const historico = useMemo(
    () => getHistoricoForScope(municipioId, municipios, seriesHistoricasMunicipais),
    [municipioId, municipios, seriesHistoricasMunicipais],
  );
  const totalDespesa = despesas.reduce((sum, despesa) => sum + despesa.valor, 0);
  const totalReceita =
    municipioId === "todos"
      ? municipios.reduce((sum, municipio) => sum + municipio.receita, 0)
      : (selectedMunicipio?.receita ?? 0);
  // Nos dados do SICONFI, "Pessoal" é natureza de despesa, não função: fica sem linha própria.
  const pessoalRow = despesas.find((despesa) => despesa.funcao === "Pessoal");
  const pessoal = pessoalRow?.valor ?? 0;
  const educacao = despesas.find((despesa) => despesa.funcao === "Educação")?.valor ?? 0;
  const saude = despesas.find((despesa) => despesa.funcao === "Saúde")?.valor ?? 0;
  const investimentos = despesas
    .filter((despesa) => ["Infraestrutura", "Transporte"].includes(despesa.funcao))
    .reduce((sum, despesa) => sum + despesa.valor, 0);
  const pessoalPct = totalDespesa ? Math.round((pessoal / totalDespesa) * 100) : 0;
  const socialPct = totalDespesa ? Math.round(((educacao + saude) / totalDespesa) * 100) : 0;
  const pressaoFiscal = totalReceita ? Math.round((totalDespesa / totalReceita) * 100) : 0;
  const maiorFuncao = despesas[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Despesas"
        description="Detalhamento das despesas públicas por função, pressão fiscal e evolução histórica."
        actions={
          <Select value={municipioId} onValueChange={setMunicipioId}>
            <SelectTrigger className="h-9 w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="todos">Visão nacional agregada</SelectItem>
              {municipios.map((municipio) => (
                <SelectItem key={municipio.id} value={municipio.id}>
                  {municipio.nome} / {municipio.uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <DataFreshness source={source} onRetry={retry} />

      {isLoading && <DataSkeleton rows={6} />}

      {error && (
        <ErrorState
          title="Falha ao carregar despesas"
          description="Nao foi possivel carregar a base de municipios para agregar despesas."
        />
      )}

      {!isLoading && !error && municipios.length === 0 && (
        <EmptyState
          title="Nenhuma despesa disponível"
          description="A base carregada nao retornou municipios para consolidar despesas."
        />
      )}

      {selectedMunicipio && (
        <Card className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Município selecionado
            </div>
            <div className="font-display text-lg font-semibold">
              {selectedMunicipio.nome}/{selectedMunicipio.uf}
            </div>
          </div>
          <Link
            to="/municipios/$id"
            params={{ id: selectedMunicipio.id }}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Abrir perfil
          </Link>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Despesa total"
          value={formatBRL(totalDespesa)}
          icon={Receipt}
          hint={`${pressaoFiscal}% da receita`}
        />
        <KpiCard
          label="Pessoal"
          value={pessoalRow ? `${pessoalPct}%` : "—"}
          icon={Users}
          hint={pessoalRow ? formatBRL(pessoal) : "Sem dado por função no SICONFI"}
          delta={pessoalRow ? { value: "limite ref. 54%", positive: pessoalPct < 54 } : undefined}
        />
        <KpiCard
          label="Saúde + Educação"
          value={`${socialPct}%`}
          icon={HeartPulse}
          hint={formatBRL(saude + educacao)}
        />
        <KpiCard
          label="Investimentos"
          value={formatBRL(investimentos)}
          icon={Activity}
          hint="infraestrutura + transporte"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Composição das despesas"
          description="Distribuição por função orçamentária no exercício de 2025"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={despesas}
                  dataKey="valor"
                  nameKey="funcao"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={105}
                  paddingAngle={2}
                >
                  {despesas.map((_, index) => (
                    <Cell key={index} fill={colors[index % colors.length]} />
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

        <ChartCard title="Evolução fiscal" description="Receita versus despesa por exercício">
          <div className="h-80 w-full">
            <ResponsiveContainer>
              <LineChart data={historico} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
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
                  dataKey="score"
                  name="Score"
                  stroke="oklch(0.78 0.12 160)"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="Funções de despesa"
        description="Valores, participação e classificação inicial por tipo de gasto"
      >
        <div className="h-72 w-full">
          <ResponsiveContainer>
            <BarChart data={despesas} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
              <XAxis
                dataKey="funcao"
                stroke="oklch(0.52 0.02 250)"
                fontSize={11}
                interval={0}
                angle={-15}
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
                {despesas.map((_, index) => (
                  <Cell key={index} fill={colors[index % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                Função
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                Participação
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                Valor
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                Classificação
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                Atenção
              </th>
            </tr>
          </thead>
          <tbody>
            {despesas.map((despesa) => {
              const participation = totalDespesa
                ? Math.round((despesa.valor / totalDespesa) * 100)
                : 0;
              const isSocial = socialFunctions.includes(despesa.funcao);
              const isPressure = despesa.funcao === "Pessoal" && participation >= 45;
              return (
                <tr key={despesa.funcao} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{despesa.funcao}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{participation}%</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatBRL(despesa.valor)}</td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="text-xs">
                      {isSocial
                        ? "Social"
                        : despesa.funcao === "Pessoal"
                          ? "Custeio"
                          : "Operacional"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <SeverityBadge level={isPressure ? "Atenção" : "Saudável"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Card className="grid gap-3 p-4 md:grid-cols-3">
        <div className="rounded-md bg-muted/40 p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Landmark className="h-3.5 w-3.5" />
            Pressão fiscal
          </div>
          <div className="mt-1 font-display text-xl font-semibold tabular-nums">
            {pressaoFiscal}%
          </div>
          <Progress value={Math.min(100, pressaoFiscal)} className="mt-2" />
        </div>
        <div className="rounded-md bg-muted/40 p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <GraduationCap className="h-3.5 w-3.5" />
            Educação
          </div>
          <div className="mt-1 font-display text-xl font-semibold tabular-nums">
            {formatBRL(educacao)}
          </div>
        </div>
        <div className="rounded-md bg-muted/40 p-3">
          <div className="text-xs text-muted-foreground">Maior função</div>
          <div className="mt-1 font-display text-xl font-semibold">
            {maiorFuncao?.funcao ?? "-"}
          </div>
        </div>
      </Card>
    </div>
  );
}
