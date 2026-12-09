import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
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

/** Tabela paginada de municípios com colunas livres. A lista já chega ordenada. */
export function TabelaMunicipios({
  linhas,
  colunas,
  vazio = "Nenhum município nesta lista.",
}: {
  linhas: Municipio[];
  colunas: ColunaMunicipio[];
  vazio?: string;
}) {
  const [pagina, setPagina] = useState(1);
  const total = Math.max(1, Math.ceil(linhas.length / POR_PAGINA));
  const atual = Math.min(pagina, total);
  const visiveis = linhas.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);

  if (!linhas.length) {
    return <Card className="p-6 text-sm text-muted-foreground">{vazio}</Card>;
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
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
                  {(atual - 1) * POR_PAGINA + i + 1}
                </TableCell>
                <TableCell className="font-medium">
                  <Link
                    to="/municipios/$id"
                    params={{ id: municipioPathParam(m) }}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {m.nome}
                  </Link>
                  <span className="ml-1.5 text-xs text-muted-foreground">{m.uf}</span>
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
      <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>{formatNum(linhas.length)} municípios</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            disabled={atual <= 1}
            onClick={() => setPagina(atual - 1)}
          >
            Anterior
          </Button>
          <span className="tabular-nums">
            Página {atual} de {total}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            disabled={atual >= total}
            onClick={() => setPagina(atual + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>
    </Card>
  );
}
