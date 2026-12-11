import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Building2, CircleDollarSign, Search, ShieldAlert, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  chartAxis,
  chartGrid,
  chartTooltip,
  formatAxisNumber,
  chartGridVertical,
} from "@/components/charts/chart-theme";

import { ChartCard } from "@/components/chart-card";
import { DataFreshness, DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { MunicipioPicker } from "@/components/municipio-picker";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useContratosData } from "@/hooks/use-observa-data";
import {
  formatBRL,
  formatDateBR,
  searchContratosMunicipais,
  type ContratoMunicipal,
} from "@/lib/observa-data";

export const Route = createFileRoute("/contratos")({
  head: () => ({
    meta: [
      { title: "Contratos — Observa Brasil" },
      {
        name: "description",
        content:
          "Contratos públicos municipais com análise de fornecedores, Pareto e concentração.",
      },
    ],
  }),
  component: ContratosPage,
});

type RiskFilter = "Todos" | ContratoMunicipal["riscoConcentracao"];

function aggregateByFornecedor(contratos: ContratoMunicipal[]) {
  const total = contratos.reduce((sum, contrato) => sum + contrato.valor, 0);
  const map = new Map<
    string,
    {
      fornecedor: string;
      documento: string;
      valor: number;
      contratos: number;
      municipios: Set<string>;
    }
  >();

  contratos.forEach((contrato) => {
    const current = map.get(contrato.fornecedor) ?? {
      fornecedor: contrato.fornecedor,
      documento: contrato.fornecedorDocumento,
      valor: 0,
      contratos: 0,
      municipios: new Set<string>(),
    };
    current.valor += contrato.valor;
    current.contratos += 1;
    current.municipios.add(`${contrato.municipio}/${contrato.uf}`);
    map.set(contrato.fornecedor, current);
  });

  let accumulated = 0;
  return Array.from(map.values())
    .sort((a, b) => b.valor - a.valor)
    .map((item) => {
      accumulated += item.valor;
      return {
        ...item,
        participacao: total ? item.valor / total : 0,
        acumulado: total ? accumulated / total : 0,
        municipiosCount: item.municipios.size,
      };
    });
}

function ContratosPage() {
  const [q, setQ] = useState("");
  const [municipioId, setMunicipioId] = useState("todos");
  const [categoria, setCategoria] = useState("todas");
  const [risco, setRisco] = useState<RiskFilter>("Todos");
  const { data, error, isLoading, retry, source } = useContratosData();
  const { contratos: allContratos, municipios } = data;

  const categorias = Array.from(new Set(allContratos.map((contrato) => contrato.categoria))).sort();

  const filtered = useMemo(() => {
    const bySearch = searchContratosMunicipais(q, allContratos);
    return bySearch
      .filter((contrato) => municipioId === "todos" || contrato.municipioId === municipioId)
      .filter((contrato) => categoria === "todas" || contrato.categoria === categoria)
      .filter((contrato) => risco === "Todos" || contrato.riscoConcentracao === risco);
  }, [allContratos, categoria, municipioId, q, risco]);

  const fornecedores = aggregateByFornecedor(filtered);
  const totalContratado = filtered.reduce((sum, contrato) => sum + contrato.valor, 0);
  const highRiskCount = filtered.filter((contrato) => contrato.riscoConcentracao === "Alto").length;
  const activeCount = filtered.filter((contrato) => contrato.status === "Vigente").length;
  const topFornecedor = fornecedores[0];
  const paretoData = fornecedores.slice(0, 8).map((fornecedor) => ({
    fornecedor: fornecedor.fornecedor,
    valor: fornecedor.valor,
    acumulado: Math.round(fornecedor.acumulado * 100),
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Contratos"
        description="Contratos públicos com análise de concentração por fornecedor e risco preliminar."
      />

      <DataFreshness source={source} onRetry={retry} />

      <Card className="flex flex-col gap-2 border-warning/40 bg-warning/10 p-4 text-sm text-warning-ink">
        <p>
          Os contratos desta página ainda são simulados. A lista completa de licitações e contratos
          do PNCP precisa de um banco de dados e está prevista para a próxima fase.
        </p>
        <Link to="/shows" className="font-medium underline underline-offset-4">
          Já com dados reais: quanto cada prefeitura gastou com shows
        </Link>
      </Card>

      {isLoading && <DataSkeleton rows={8} />}

      {error && (
        <ErrorState
          title="Falha ao carregar contratos"
          description="Nao foi possivel carregar os contratos municipais."
        />
      )}

      {!isLoading && !error && (
        <Card className="p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_220px_180px_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar contrato, fornecedor, município..."
                className="pl-8 h-9"
              />
            </div>
            <MunicipioPicker
              municipios={municipios}
              value={municipioId}
              onChange={setMunicipioId}
              allLabel="Todos os municípios"
              className="w-full"
            />
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas categorias</SelectItem>
                {categorias.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={risco} onValueChange={(v) => setRisco(v as RiskFilter)}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Todos">Todos riscos</SelectItem>
                <SelectItem value="Alto">Alto</SelectItem>
                <SelectItem value="Médio">Médio</SelectItem>
                <SelectItem value="Baixo">Baixo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>
      )}

      {!isLoading && !error && filtered.length === 0 && (
        <EmptyState
          title="Nenhum contrato encontrado"
          description="Ajuste busca, municipio, categoria ou risco para ampliar os resultados."
        />
      )}

      {!isLoading && !error && filtered.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard
              label="Total contratado"
              value={formatBRL(totalContratado)}
              icon={CircleDollarSign}
              hint={`${filtered.length} contratos`}
            />
            <KpiCard
              label="Fornecedores"
              value={`${fornecedores.length}`}
              icon={Users}
              hint="base filtrada"
            />
            <KpiCard
              label="Contratos vigentes"
              value={`${activeCount}`}
              icon={Building2}
              hint="em execução"
            />
            <KpiCard
              label="Risco alto"
              value={`${highRiskCount}`}
              icon={ShieldAlert}
              delta={{
                value: `${Math.round((highRiskCount / Math.max(filtered.length, 1)) * 100)}%`,
                positive: false,
              }}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
            <ChartCard
              title="Pareto de fornecedores"
              description="Maiores fornecedores por valor contratado na base filtrada"
            >
              <div className="h-80 w-full">
                <ResponsiveContainer>
                  <BarChart
                    data={paretoData}
                    layout="vertical"
                    margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid {...chartGridVertical} />
                    <XAxis {...chartAxis} type="number" tickFormatter={formatAxisNumber} />
                    <YAxis
                      {...chartAxis}
                      type="category"
                      dataKey="fornecedor"
                      width={148}
                      interval={0}
                    />
                    <Tooltip
                      formatter={(value, name) =>
                        name === "acumulado" ? `${value}%` : formatBRL(Number(value))
                      }
                      {...chartTooltip}
                    />
                    <Bar dataKey="valor" name="Valor contratado" radius={[0, 4, 4, 0]} barSize={16}>
                      {paretoData.map((_, index) => (
                        <Cell key={index} fill={index === 0 ? "var(--chart-1)" : "var(--seq-3)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <Card className="p-5">
              <div className="font-display text-base font-semibold">Concentração</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Participação do maior fornecedor na base filtrada.
              </p>
              <div className="mt-5">
                <div className="font-numeric text-3xl font-semibold tabular-nums text-primary">
                  {topFornecedor ? `${Math.round(topFornecedor.participacao * 100)}%` : "0%"}
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  {topFornecedor?.fornecedor ?? "Sem fornecedor"}
                </div>
                <Progress
                  value={topFornecedor ? topFornecedor.participacao * 100 : 0}
                  className="mt-4"
                />
              </div>
              <div className="mt-5 space-y-3">
                {fornecedores.slice(0, 5).map((fornecedor) => (
                  <div
                    key={fornecedor.fornecedor}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">{fornecedor.fornecedor}</div>
                      <div className="text-xs text-muted-foreground">
                        {fornecedor.contratos} contratos · {fornecedor.municipiosCount} municípios
                      </div>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <div className="font-medium">
                        {Math.round(fornecedor.participacao * 100)}%
                      </div>
                      <div className="text-muted-foreground">
                        acum. {Math.round(fornecedor.acumulado * 100)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Fornecedor / Objeto</TableHead>
                    <TableHead className="text-xs">Município</TableHead>
                    <TableHead className="text-xs">Categoria</TableHead>
                    <TableHead className="text-xs">Modalidade</TableHead>
                    <TableHead className="text-xs text-right">Valor</TableHead>
                    <TableHead className="text-xs">Vigência</TableHead>
                    <TableHead className="text-xs">Risco</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((contrato) => (
                    <TableRow key={contrato.id} className="hover:bg-muted/40">
                      <TableCell>
                        <div className="font-medium">{contrato.fornecedor}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {contrato.objeto}
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                          {contrato.fornecedorDocumento}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        <Link
                          to="/municipios/$id"
                          params={{ id: contrato.municipioId }}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {contrato.municipio}
                        </Link>
                        <span className="ml-1 text-xs text-muted-foreground">/{contrato.uf}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {contrato.categoria}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {contrato.modalidade}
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
                      <TableCell>
                        <SeverityBadge
                          level={
                            contrato.status === "Vigente"
                              ? "Saudável"
                              : contrato.status === "Suspenso"
                                ? "Crítico"
                                : "Info"
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
