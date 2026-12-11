import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { DataSkeleton, EmptyState, ErrorState } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEstadosData } from "@/hooks/use-observa-data";
import { dependenciaFontes, luzCapag, ultimoAnoFontes } from "@/lib/contas";
import { formatNum, formatReais } from "@/lib/format";

export const Route = createFileRoute("/estados/")({
  head: () => ({
    meta: [
      { title: "As contas dos 27 estados — Observa Brasil" },
      {
        name: "description",
        content:
          "Quais governos estaduais gastam mais do que arrecadam, quanto depende da União, a nota do Tesouro e quantas cidades de cada estado estão no vermelho.",
      },
    ],
  }),
  component: EstadosPage,
});

const pct = (v: number | null | undefined) =>
  v == null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function EstadosPage() {
  const { estados, error, isLoading, disponivel, retry } = useEstadosData();

  const linhas = useMemo(
    () =>
      estados
        .map((e) => {
          const ultimo = e.serieHistorica.at(-1);
          const resultado = ultimo ? ultimo.receita - ultimo.despesa : null;
          const fontes = ultimoAnoFontes(e.fontes);
          return {
            e,
            ultimo,
            resultado,
            resultadoPct:
              ultimo && resultado !== null && ultimo.receita
                ? (resultado / ultimo.receita) * 100
                : null,
            dependencia: fontes ? dependenciaFontes(fontes[1]) : null,
            capag: luzCapag(e.capag),
          };
        })
        .sort((a, b) => (a.resultadoPct ?? Infinity) - (b.resultadoPct ?? Infinity)),
    [estados],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="As contas dos 27 estados"
        description="Governos estaduais do mais no vermelho ao mais no azul no último balanço entregue ao Tesouro."
      />

      {isLoading && <DataSkeleton rows={10} />}
      {error && (
        <ErrorState
          title="Falha ao carregar os estados"
          description="Tente novamente em instantes."
          onRetry={retry}
        />
      )}
      {!isLoading && !error && (!disponivel || estados.length === 0) && (
        <EmptyState
          title="Contas dos estados ainda não publicadas"
          description="Elas chegam na próxima atualização da base pública."
        />
      )}

      {!isLoading && !error && linhas.length > 0 && (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-border md:hidden">
            {linhas.map(({ e, ultimo, resultado, resultadoPct, dependencia, capag }) => (
              <li key={e.uf} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to="/estados/$uf"
                    params={{ uf: e.uf.toLowerCase() }}
                    className="text-[0.9375rem] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {e.nome}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">{e.uf}</span>
                  </Link>
                  {resultado !== null && (
                    <span
                      className={`text-right text-sm tabular-nums ${resultado < 0 ? "font-semibold text-destructive" : ""}`}
                    >
                      {formatReais(resultado * 1e6)}
                      <span className="block text-[0.7rem] font-normal text-muted-foreground">
                        {pct(resultadoPct)} em {ultimo?.exercicio}
                      </span>
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Anos no vermelho</dt>
                    <dd className="tabular-nums">
                      {e.deficitAnos} de {e.serieHistorica.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Nota do Tesouro</dt>
                    <dd className="flex items-center gap-1.5">
                      <span className="font-numeric font-bold">{capag.valor}</span>
                      {capag.nivel !== "Info" && <SeverityBadge level={capag.nivel} />}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">União e Fundeb</dt>
                    <dd className="tabular-nums">{pct(dependencia)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Cidades no vermelho</dt>
                    <dd className="tabular-nums">
                      {e.municipios
                        ? `${formatNum(e.municipios.deficitUltimoAno)} de ${formatNum(e.municipios.comDados)}`
                        : "—"}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Estado</TableHead>
                  <TableHead className="text-right text-xs">Resultado</TableHead>
                  <TableHead className="text-xs">Anos no vermelho</TableHead>
                  <TableHead className="text-right text-xs">União e Fundeb</TableHead>
                  <TableHead className="text-right text-xs">Pessoal</TableHead>
                  <TableHead className="text-xs">Nota do Tesouro</TableHead>
                  <TableHead className="text-right text-xs">Cidades no vermelho</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map(({ e, ultimo, resultado, resultadoPct, dependencia, capag }) => (
                  <TableRow key={e.uf} className="hover:bg-muted/40">
                    <TableCell className="font-medium">
                      <Link
                        to="/estados/$uf"
                        params={{ uf: e.uf.toLowerCase() }}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {e.nome}
                      </Link>
                      <span className="ml-1.5 text-xs text-muted-foreground">{e.uf}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {resultado === null ? (
                        "—"
                      ) : (
                        <span
                          className={resultado < 0 ? "font-semibold text-destructive" : undefined}
                        >
                          {formatReais(resultado * 1e6)}
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({pct(resultadoPct)})
                          </span>
                        </span>
                      )}
                      {ultimo && (
                        <div className="text-[0.7rem] text-muted-foreground">
                          {ultimo.exercicio}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {e.deficitAnos} de {e.serieHistorica.length}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{pct(dependencia)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {pct(e.rgf?.pessoalPct)}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-numeric font-bold">{capag.valor}</span>
                        {capag.nivel !== "Info" && <SeverityBadge level={capag.nivel} />}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.municipios
                        ? `${formatNum(e.municipios.deficitUltimoAno)} de ${formatNum(e.municipios.comDados)}`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            "União e Fundeb" soma transferências federais e do Fundeb sobre a receita total do
            governo estadual. Pessoal é a despesa do Poder Executivo sobre a receita corrente
            líquida (limite de 49%).
          </p>
        </Card>
      )}
    </div>
  );
}
