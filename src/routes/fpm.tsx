import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, Coins, Landmark, TrendingUp, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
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
  type Municipio,
  type ReceitaMunicipal,
  type SerieHistoricaMunicipal,
} from "@/lib/observa-data";

export const Route = createFileRoute("/fpm")({
  head: () => ({
    meta: [
      { title: "FPM — Observa Brasil" },
      {
        name: "description",
        content:
          "Fundo de Participação dos Municípios: dependência fiscal, ranking e evolução histórica.",
      },
    ],
  }),
  component: FpmPage,
});

type DependenciaLabel = "Muito Baixa" | "Baixa" | "Média" | "Alta" | "Muito Alta";

function classifyDependencia(value: number): DependenciaLabel {
  if (value < 0.2) return "Muito Baixa";
  if (value < 0.4) return "Baixa";
  if (value < 0.6) return "Média";
  if (value < 0.8) return "Alta";
  return "Muito Alta";
}

function riskFromDependencia(label: DependenciaLabel) {
  if (label === "Muito Alta") return "Crítico";
  if (label === "Alta") return "Atenção";
  return "Saudável";
}

function getFpmProfile(municipio: Municipio, receitasMunicipais: ReceitaMunicipal[]) {
  const receitas = receitasMunicipais.filter((receita) => receita.municipioId === municipio.id);
  const fpm = receitas.find((receita) => receita.origem === "FPM")?.valor ?? 0;
  const transferencias = receitas
    .filter((receita) => ["FPM", "Fundeb", "SUS", "Convênios", "Emendas"].includes(receita.origem))
    .reduce((sum, receita) => sum + receita.valor, 0);
  const fpmShare = municipio.receita ? fpm / municipio.receita : 0;
  const dependencia = municipio.receita ? transferencias / municipio.receita : 0;
  const label = classifyDependencia(dependencia);

  return {
    municipio,
    fpm,
    transferencias,
    fpmShare,
    dependencia,
    label,
  };
}

function getHistoricoForScope(municipioId: string, series: SerieHistoricaMunicipal[]) {
  if (municipioId !== "todos") {
    return series.filter((row) => row.municipioId === municipioId);
  }

  const byYear = new Map<
    number,
    { exercicio: number; receita: number; fpm: number; receitaPropria: number }
  >();
  series.forEach((row) => {
    const current = byYear.get(row.exercicio) ?? {
      exercicio: row.exercicio,
      receita: 0,
      fpm: 0,
      receitaPropria: 0,
    };
    current.receita += row.receita;
    current.fpm += row.fpm;
    current.receitaPropria += row.receitaPropria;
    byYear.set(row.exercicio, current);
  });

  return Array.from(byYear.values()).sort((a, b) => a.exercicio - b.exercicio);
}

function FpmPage() {
  const [municipioId, setMunicipioId] = useState("todos");
  const { data, error, isLoading, retry, source } = useMunicipalFinanceData();
  const { municipios, receitasMunicipais, seriesHistoricasMunicipais } = data;
  const selectedMunicipio = municipios.find((municipio) => municipio.id === municipioId);
  const profiles = useMemo(
    () => municipios.map((municipio) => getFpmProfile(municipio, receitasMunicipais)),
    [municipios, receitasMunicipais],
  );
  const scopedProfiles =
    municipioId === "todos"
      ? profiles
      : profiles.filter((profile) => profile.municipio.id === municipioId);
  const historico = useMemo(
    () => getHistoricoForScope(municipioId, seriesHistoricasMunicipais),
    [municipioId, seriesHistoricasMunicipais],
  );
  const totalFpm = scopedProfiles.reduce((sum, profile) => sum + profile.fpm, 0);
  const totalReceita = scopedProfiles.reduce((sum, profile) => sum + profile.municipio.receita, 0);
  const totalTransferencias = scopedProfiles.reduce(
    (sum, profile) => sum + profile.transferencias,
    0,
  );
  const dependencia = totalReceita ? totalTransferencias / totalReceita : 0;
  const dependenciaLabel = classifyDependencia(dependencia);
  const fpmShare = totalReceita ? totalFpm / totalReceita : 0;
  const highDependency = profiles.filter(
    (profile) => profile.label === "Alta" || profile.label === "Muito Alta",
  ).length;
  const ranking = [...profiles].sort((a, b) => b.dependencia - a.dependencia).slice(0, 10);
  const tableProfiles = [...profiles].sort((a, b) => b.dependencia - a.dependencia);
  const topFpm = [...profiles].sort((a, b) => b.fpm - a.fpm)[0];
  const chartData = ranking.map((profile) => ({
    municipio: `${profile.municipio.nome}/${profile.municipio.uf}`,
    dependencia: Math.round(profile.dependencia * 100),
    fpm: profile.fpm,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="FPM"
        description="Dependência fiscal, repasses do Fundo de Participação dos Municípios e evolução histórica."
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
          title="Falha ao carregar FPM"
          description="Nao foi possivel carregar a base de municipios para calcular transferencias."
        />
      )}

      {!isLoading && !error && municipios.length === 0 && (
        <EmptyState
          title="Nenhum dado de FPM disponível"
          description="A base carregada nao retornou municipios para consolidar FPM."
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
          label="FPM total"
          value={formatBRL(totalFpm)}
          icon={Coins}
          hint={`${Math.round(fpmShare * 100)}% da receita`}
        />
        <KpiCard
          label="Dependência fiscal"
          value={`${Math.round(dependencia * 100)}%`}
          icon={Landmark}
          hint={dependenciaLabel}
        />
        <KpiCard
          label="Transferências"
          value={formatBRL(totalTransferencias)}
          icon={Wallet}
          hint="FPM + demais repasses"
        />
        <KpiCard
          label="Alta dependência"
          value={`${highDependency}`}
          icon={AlertTriangle}
          hint="municípios da amostra"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <ChartCard
          title="Evolução do FPM"
          description="FPM, receita total e receita própria por exercício"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer>
              <LineChart data={historico} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                <XAxis dataKey="exercicio" stroke="oklch(0.52 0.02 250)" fontSize={11} />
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
                <Line
                  type="monotone"
                  dataKey="fpm"
                  name="FPM"
                  stroke="oklch(0.28 0.08 255)"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="receita"
                  name="Receita total"
                  stroke="oklch(0.5 0.13 230)"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="receitaPropria"
                  name="Receita própria"
                  stroke="oklch(0.78 0.12 160)"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-display text-base font-semibold">Classificação</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Dependência fiscal = transferências / receita total.
              </p>
            </div>
            <SeverityBadge level={riskFromDependencia(dependenciaLabel)} />
          </div>
          <div className="mt-5">
            <div className="font-display text-4xl font-semibold tabular-nums text-primary">
              {Math.round(dependencia * 100)}%
            </div>
            <div className="mt-1 text-sm text-muted-foreground">{dependenciaLabel}</div>
            <Progress value={Math.round(dependencia * 100)} className="mt-4" />
          </div>
          <div className="mt-5 space-y-2 text-xs text-muted-foreground">
            <div>0-20% = Muito Baixa</div>
            <div>20-40% = Baixa</div>
            <div>40-60% = Média</div>
            <div>60-80% = Alta</div>
            <div>80-100% = Muito Alta</div>
          </div>
        </Card>
      </div>

      <ChartCard
        title="Municípios mais dependentes"
        description="Ranking por participação de transferências na receita total"
      >
        <div className="h-80 w-full">
          <ResponsiveContainer>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 5, right: 12, left: 80, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="oklch(0.92 0.01 240)"
                horizontal={false}
              />
              <XAxis type="number" stroke="oklch(0.52 0.02 250)" fontSize={11} />
              <YAxis
                type="category"
                dataKey="municipio"
                stroke="oklch(0.52 0.02 250)"
                fontSize={11}
                width={140}
              />
              <Tooltip
                formatter={(value, name) =>
                  name === "fpm" ? formatBRL(Number(value)) : `${value}%`
                }
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid oklch(0.91 0.01 240)",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="dependencia" name="Dependência" radius={[0, 4, 4, 0]}>
                {chartData.map((item, index) => (
                  <Cell
                    key={index}
                    fill={
                      item.dependencia >= 80
                        ? "oklch(0.58 0.22 27)"
                        : item.dependencia >= 60
                          ? "oklch(0.78 0.15 75)"
                          : "oklch(0.5 0.13 230)"
                    }
                  />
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
                Município
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                Receita
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                FPM
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                FPM / Receita
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                Dependência
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                Classificação
              </th>
            </tr>
          </thead>
          <tbody>
            {tableProfiles.map((profile) => (
              <tr key={profile.municipio.id} className="border-t border-border">
                <td className="px-4 py-3 font-medium">
                  <Link
                    to="/municipios/$id"
                    params={{ id: profile.municipio.id }}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {profile.municipio.nome}
                  </Link>
                  <span className="ml-1 text-xs text-muted-foreground">
                    /{profile.municipio.uf}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatBRL(profile.municipio.receita)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatBRL(profile.fpm)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {Math.round(profile.fpmShare * 100)}%
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {Math.round(profile.dependencia * 100)}%
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <SeverityBadge level={riskFromDependencia(profile.label)} />
                    <Badge variant="secondary" className="text-xs">
                      {profile.label}
                    </Badge>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="grid gap-3 p-4 md:grid-cols-3">
        <div className="rounded-md bg-muted/40 p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
            Maior dependência
          </div>
          <div className="mt-1 font-display text-xl font-semibold">
            {ranking[0]?.municipio.nome ?? "-"}
          </div>
        </div>
        <div className="rounded-md bg-muted/40 p-3">
          <div className="text-xs text-muted-foreground">Maior FPM</div>
          <div className="mt-1 font-display text-xl font-semibold">
            {topFpm?.municipio.nome ?? "-"}
          </div>
        </div>
        <div className="rounded-md bg-muted/40 p-3">
          <div className="text-xs text-muted-foreground">Atenção</div>
          <div className="mt-1 font-display text-xl font-semibold tabular-nums">
            {highDependency} municípios
          </div>
        </div>
      </Card>
    </div>
  );
}
