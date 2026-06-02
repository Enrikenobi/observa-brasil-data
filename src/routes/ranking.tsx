import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Medal, Trophy } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { municipios } from "@/data/mock";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Ranking Nacional — Observa Brasil" },
      { name: "description", content: "Classificação nacional dos municípios por transparência, eficiência fiscal e indicadores sociais." },
    ],
  }),
  component: RankingPage,
});

const indicadores = [
  { key: "transparencia", label: "Transparência" },
  { key: "eficiencia", label: "Eficiência Fiscal" },
  { key: "idh", label: "IDH" },
  { key: "receitaPerCapita", label: "Receita per capita" },
] as const;

function RankingPage() {
  const [ind, setInd] = useState<(typeof indicadores)[number]["key"]>("transparencia");

  const sorted = useMemo(() => {
    return [...municipios].sort((a, b) => (b as any)[ind] - (a as any)[ind]).slice(0, 30);
  }, [ind]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ranking Nacional"
        description="Classificação dos municípios brasileiros por indicador selecionado."
        actions={
          <Select value={ind} onValueChange={(v) => setInd(v as typeof ind)}>
            <SelectTrigger className="h-9 w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              {indicadores.map((i) => <SelectItem key={i.key} value={i.key}>{i.label}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {sorted.slice(0, 3).map((m, i) => {
          const colors = ["bg-[color:oklch(0.85_0.13_85)]", "bg-[color:oklch(0.82_0.02_240)]", "bg-[color:oklch(0.65_0.1_45)]"];
          const Icon = i === 0 ? Trophy : Medal;
          return (
            <Card key={m.id} className="p-5">
              <div className="flex items-center gap-3">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full ${colors[i]} text-white`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">#{i + 1}</div>
                  <div className="font-display text-lg font-semibold">{m.nome}<span className="ml-1 text-xs font-normal text-muted-foreground">/{m.uf}</span></div>
                </div>
                <div className="ml-auto font-display text-2xl font-semibold tabular-nums text-primary">
                  {ind === "idh" ? (m as any)[ind].toFixed(3) : ind === "receitaPerCapita" ? `R$ ${(m as any)[ind].toLocaleString("pt-BR")}` : (m as any)[ind]}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs w-16">Posição</TableHead>
                <TableHead className="text-xs">Município</TableHead>
                <TableHead className="text-xs">UF</TableHead>
                <TableHead className="text-xs">Porte</TableHead>
                <TableHead className="text-xs text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((m, i) => (
                <TableRow key={m.id}>
                  <TableCell className="font-display font-semibold text-primary tabular-nums">#{i + 1}</TableCell>
                  <TableCell className="font-medium">{m.nome}</TableCell>
                  <TableCell className="text-muted-foreground">{m.uf}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{m.porte}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {ind === "idh" ? (m as any)[ind].toFixed(3) : ind === "receitaPerCapita" ? `R$ ${(m as any)[ind].toLocaleString("pt-BR")}` : (m as any)[ind]}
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
