import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { ChartCard } from "@/components/chart-card";
import { KpiCard } from "@/components/kpi-card";
import { Receipt, Users, Activity } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, PieChart, Pie,
} from "recharts";
import { composicaoDespesas, serieReceitaDespesa, formatBRL } from "@/lib/observa-data";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/despesas")({
  head: () => ({
    meta: [
      { title: "Despesas — Observa Brasil" },
      { name: "description", content: "Análise das despesas municipais por função e evolução temporal." },
    ],
  }),
  component: DespesasPage,
});

const COLORS = ["oklch(0.28 0.08 255)", "oklch(0.5 0.13 230)", "oklch(0.62 0.14 200)", "oklch(0.72 0.13 230)", "oklch(0.78 0.12 160)", "oklch(0.6 0.04 240)"];

function DespesasPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Despesas" description="Detalhamento das despesas públicas municipais por função." />

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Despesa total" value={formatBRL(91_180)} delta={{ value: "+6,1%", positive: false }} icon={Receipt} />
        <KpiCard label="Despesa com pessoal" value="42%" delta={{ value: "+0,8%", positive: false }} icon={Users} hint="limite LRF: 54%" />
        <KpiCard label="Investimentos" value="11%" delta={{ value: "+0,3%", positive: true }} icon={Activity} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Composição das despesas" description="Por função orçamentária (%)">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={composicaoDespesas} dataKey="valor" nameKey="categoria" cx="50%" cy="50%" outerRadius={100} label={{ fontSize: 11 }}>
                  {composicaoDespesas.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Despesa mensal" description="Série de 12 meses (R$ milhões)">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <BarChart data={serieReceitaDespesa} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                <XAxis dataKey="mes" stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="despesa" name="Despesa" fill="oklch(0.28 0.08 255)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Função</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Participação</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Valor</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Variação</th>
            </tr>
          </thead>
          <tbody>
            {composicaoDespesas.map((c, i) => (
              <tr key={c.categoria} className="border-t border-border">
                <td className="px-4 py-3 font-medium">{c.categoria}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.valor}%</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatBRL(c.valor * 912)}</td>
                <td className={`px-4 py-3 text-right tabular-nums ${i % 2 ? "text-[color:oklch(0.42_0.15_155)]" : "text-destructive"}`}>
                  {i % 2 ? "-" : "+"}{((i + 1) * 0.7).toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
