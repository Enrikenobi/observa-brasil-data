import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Paginacao, usePaginacao } from "@/components/paginacao";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNum } from "@/lib/format";
import { municipioPathParam } from "@/lib/municipio-url";
import type { Municipio } from "@/lib/observa-data";

export type ColunaMunicipio = {
  titulo: string;
  valor: (m: Municipio) => ReactNode;
  alinhar?: "direita";
};

const POR_PAGINA = 25;

function NomeMunicipio({ m }: { m: Municipio }) {
  return (
    <>
      <Link
        to="/municipios/$id"
        params={{ id: municipioPathParam(m) }}
        className="text-primary underline-offset-4 hover:underline"
      >
        {m.nome}
      </Link>
      <span className="ml-1.5 text-xs text-muted-foreground">{m.uf}</span>
    </>
  );
}

/**
 * Lista paginada de municípios com colunas livres. A lista já chega ordenada.
 * No celular vira cartões (nome em cima, valores em pares rótulo/valor); a partir de md, tabela.
 */
export function TabelaMunicipios({
  linhas,
  colunas,
  vazio = "Nenhum município nesta lista.",
}: {
  linhas: Municipio[];
  colunas: ColunaMunicipio[];
  vazio?: string;
}) {
  const { atual, total, inicio, visiveis, setPagina } = usePaginacao(linhas, POR_PAGINA);

  if (!linhas.length) {
    return <Card className="p-6 text-sm text-muted-foreground">{vazio}</Card>;
  }

  return (
    <Card className="overflow-hidden p-0">
      <ol className="divide-y divide-border md:hidden">
        {visiveis.map((m, i) => (
          <li key={m.id} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-baseline gap-2 text-[0.9375rem] font-medium">
              <span className="w-6 shrink-0 text-xs tabular-nums text-muted-foreground">
                {inicio + i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <NomeMunicipio m={m} />
              </span>
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                {formatNum(m.populacao)} hab.
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 pl-8 text-sm">
              {colunas.map((c) => (
                <div key={c.titulo} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{c.titulo}</dt>
                  <dd className="tabular-nums">{c.valor(m)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <div className="hidden overflow-x-auto md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 text-xs">#</TableHead>
              <TableHead className="text-xs">Município</TableHead>
              <TableHead className="text-right text-xs">População</TableHead>
              {colunas.map((c) => (
                <TableHead key={c.titulo} className={c.alinhar ? "text-right text-xs" : "text-xs"}>
                  {c.titulo}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visiveis.map((m, i) => (
              <TableRow key={m.id} className="hover:bg-muted/40">
                <TableCell className="tabular-nums text-muted-foreground">
                  {inicio + i + 1}
                </TableCell>
                <TableCell className="font-medium">
                  <NomeMunicipio m={m} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNum(m.populacao)}</TableCell>
                {colunas.map((c) => (
                  <TableCell
                    key={c.titulo}
                    className={c.alinhar ? "text-right tabular-nums" : undefined}
                  >
                    {c.valor(m)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Paginacao atual={atual} total={total} quantidade={linhas.length} onChange={setPagina} />
    </Card>
  );
}
