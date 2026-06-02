import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { contratos, formatBRL } from "@/data/mock";
import { useState } from "react";

export const Route = createFileRoute("/contratos")({
  head: () => ({
    meta: [
      { title: "Contratos — Observa Brasil" },
      { name: "description", content: "Contratos públicos municipais com detalhes de fornecedor, objeto e vigência." },
    ],
  }),
  component: ContratosPage,
});

function ContratosPage() {
  const [q, setQ] = useState("");
  const filtered = contratos.filter((c) =>
    !q || c.fornecedor.toLowerCase().includes(q.toLowerCase()) || c.objeto.toLowerCase().includes(q.toLowerCase()) || c.municipio.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Contratos" description="Contratos públicos vigentes e encerrados, com rastreio de fornecedores." />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar contrato, fornecedor, município..." className="pl-8 h-9" />
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">ID</TableHead>
                <TableHead className="text-xs">Fornecedor / Objeto</TableHead>
                <TableHead className="text-xs">Município</TableHead>
                <TableHead className="text-xs">Modalidade</TableHead>
                <TableHead className="text-xs text-right">Valor</TableHead>
                <TableHead className="text-xs">Vigência</TableHead>
                <TableHead className="text-xs">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id} className="hover:bg-muted/40">
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.id}</TableCell>
                  <TableCell>
                    <div className="font-medium">{c.fornecedor}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{c.objeto}</div>
                  </TableCell>
                  <TableCell className="text-sm">{c.municipio}<span className="ml-1 text-xs text-muted-foreground">/{c.uf}</span></TableCell>
                  <TableCell><Badge variant="secondary" className="text-xs">{c.modalidade}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{formatBRL(c.valor)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(c.inicio).toLocaleDateString("pt-BR")} → {new Date(c.fim).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell>
                    <SeverityBadge level={c.status === "Vigente" ? "Saudável" : c.status === "Suspenso" ? "Crítico" : "Info"} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
