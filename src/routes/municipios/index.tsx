import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";

import { DataFreshness, DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Paginacao, usePaginacao } from "@/components/paginacao";
import { SeverityBadge } from "@/components/severity-badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { useMunicipiosIndexData, useReceitasByMunicipio } from "@/hooks/use-observa-data";
import { getMunicipioAnalytics } from "@/lib/analytics";
import { formatNum, formatBRL } from "@/lib/observa-data";
import { formatMilhoes } from "@/lib/format";
import { municipioPathParam } from "@/lib/municipio-url";

export const Route = createFileRoute("/municipios/")({
  head: () => ({
    meta: [
      { title: "Municípios — Observa Brasil" },
      {
        name: "description",
        content:
          "Lista nacional de municípios monitorados, com filtros por UF, porte e status fiscal.",
      },
    ],
  }),
  component: MunicipiosPage,
});

const POR_PAGINA = 50;

function MunicipiosPage() {
  const [q, setQ] = useState("");
  const [uf, setUf] = useState<string>("todas");
  const [porte, setPorte] = useState<string>("todos");
  const { data, error, isLoading, retry, source } = useMunicipiosIndexData({ query: q, uf, porte });
  const { filtered, municipios, ufs } = data;
  const receitasByMunicipio = useReceitasByMunicipio();
  const {
    atual: paginaAtual,
    total: totalPaginas,
    visiveis,
    setPagina,
  } = usePaginacao(filtered, POR_PAGINA);
  // Municípios reais (código IBGE) não têm IDH nem score com fonte oficial ainda.
  const temIdh = visiveis.some((m) => m.idh !== null);
  const temScore = visiveis.some((m) => !m.codigoIbge);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Municípios"
        description="Base nacional de municípios brasileiros monitorados pela plataforma."
      />

      <DataFreshness source={source} onRetry={retry} />

      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPagina(1);
              }}
              placeholder="Buscar município..."
              className="pl-8 h-9"
            />
          </div>
          <Select
            value={uf}
            onValueChange={(v) => {
              setUf(v);
              setPagina(1);
            }}
          >
            <SelectTrigger className="h-9 w-full md:w-40">
              <SelectValue placeholder="UF" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as UFs</SelectItem>
              {ufs.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={porte}
            onValueChange={(v) => {
              setPorte(v);
              setPagina(1);
            }}
          >
            <SelectTrigger className="h-9 w-full md:w-44">
              <SelectValue placeholder="Porte" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os portes</SelectItem>
              <SelectItem value="Pequeno">Pequeno</SelectItem>
              <SelectItem value="Médio">Médio</SelectItem>
              <SelectItem value="Grande">Grande</SelectItem>
              <SelectItem value="Metrópole">Metrópole</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {isLoading && <DataSkeleton rows={8} />}

      {error && (
        <ErrorState
          title="Falha ao carregar municípios"
          description="Nao foi possivel carregar a lista de municipios."
        />
      )}

      {!isLoading && !error && filtered.length === 0 && (
        <EmptyState
          title="Nenhum município encontrado"
          description="Ajuste busca, UF ou porte para ampliar os resultados."
        />
      )}

      {!isLoading && !error && filtered.length > 0 && (
        <Card className="overflow-hidden p-0">
          {/* IDH e score ainda não têm fonte oficial nos dados reais: a coluna só aparece com dado. */}
          <ul className="divide-y divide-border md:hidden">
            {visiveis.map((m) => {
              const analytics = getMunicipioAnalytics(m, { receitasByMunicipio });
              return (
                <li key={m.id} className="flex flex-col gap-1.5 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to="/municipios/$id"
                      params={{ id: municipioPathParam(m) }}
                      className="text-[0.9375rem] font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {m.nome}
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        {m.uf}
                      </span>
                    </Link>
                    <SeverityBadge
                      level={
                        m.status === "Saudável"
                          ? "Saudável"
                          : m.status === "Atenção"
                            ? "Atenção"
                            : "Crítico"
                      }
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                    <span>{formatNum(m.populacao)} hab.</span>
                    <span>Receita {formatMilhoes(m.receita)}</span>
                    <span>Despesa {formatMilhoes(m.despesa)}</span>
                    {analytics.score !== null && <span>Score {analytics.score}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Município</TableHead>
                  <TableHead className="text-xs">UF</TableHead>
                  <TableHead className="text-xs text-right">População</TableHead>
                  {temIdh && <TableHead className="text-xs text-right">IDH</TableHead>}
                  <TableHead className="text-xs text-right">Receita (R$ mi)</TableHead>
                  <TableHead className="text-xs text-right">Despesa (R$ mi)</TableHead>
                  <TableHead className="text-xs">Porte</TableHead>
                  {temScore && <TableHead className="text-xs text-right">Score</TableHead>}
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((m) => {
                  const analytics = getMunicipioAnalytics(m, { receitasByMunicipio });
                  return (
                    <TableRow key={m.id} className="hover:bg-muted/40">
                      <TableCell className="font-medium">
                        <Link
                          to="/municipios/$id"
                          params={{ id: municipioPathParam(m) }}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {m.nome}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{m.uf}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNum(m.populacao)}
                      </TableCell>
                      {temIdh && (
                        <TableCell className="text-right tabular-nums">
                          {m.idh === null ? "—" : m.idh.toFixed(3)}
                        </TableCell>
                      )}
                      <TableCell className="text-right tabular-nums">
                        {formatBRL(m.receita)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatBRL(m.despesa)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{m.porte}</TableCell>
                      {temScore && (
                        <TableCell className="text-right tabular-nums font-medium">
                          {analytics.score ?? "—"}
                        </TableCell>
                      )}
                      <TableCell>
                        <SeverityBadge
                          level={
                            m.status === "Saudável"
                              ? "Saudável"
                              : m.status === "Atenção"
                                ? "Atenção"
                                : "Crítico"
                          }
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Paginacao
            atual={paginaAtual}
            total={totalPaginas}
            quantidade={filtered.length}
            rotulo={`de ${formatNum(municipios.length)} municípios`}
            onChange={setPagina}
          />
        </Card>
      )}
    </div>
  );
}
