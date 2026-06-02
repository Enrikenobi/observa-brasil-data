import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { ChartCard } from "@/components/chart-card";
import { KpiCard } from "@/components/kpi-card";
import { TrendingUp, Wallet, Receipt } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell,
} from "recharts";
import { composicaoReceitas, serieReceitaDespesa, formatBRL } from "@/lib/observa-data";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/receitas")({
  head: () => ({
    meta: [
      { title: "Receitas — Observa Brasil" },
      { name: "description", content: "Análise das receitas municipais por categoria e série histórica." },
    ],
  }),
  component: ReceitasPage,
});

const COLORS = ["oklch(0.28 0.08 255)", "oklch(0.5 0.13 230)", "oklch(0.62 0.14 200)", "oklch(0.72 0.13 230)", "oklch(0.78 0.12 160)", "oklch(0.6 0.04 240)"];

function ReceitasPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Receitas" description="Composição e evolução das receitas municipais." />

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Receita total" value={formatBRL(98_420)} delta={{ value: "+4,8%", positive: true }} icon={Wallet} />
        <KpiCard label="Maior fonte" value="FPM" hint="32% do total" icon={TrendingUp} />
        <KpiCard label="Arrecadação própria" value="38%" delta={{ value: "+1,2%", positive: true }} icon={Receipt} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Composição das receitas" description="Distribuição por origem (%)">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <BarChart data={composicaoReceitas} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                <XAxis dataKey="categoria" stroke="oklch(0.52 0.02 250)" fontSize={11} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
                <Bar dataKey="valor" radius={[4, 4, 0, 0]}>
                  {composicaoReceitas.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Receita mensal" description="Série de 12 meses (R$ milhões)">
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <BarChart data={serieReceitaDespesa} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
                <XAxis dataKey="mes" stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="receita" name="Receita" fill="oklch(0.5 0.13 230)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Categoria</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Participação</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Valor estimado</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Variação</th>
            </tr>
          </thead>
          <tbody>
            {composicaoReceitas.map((c, i) => (
              <tr key={c.categoria} className="border-t border-border">
                <td className="px-4 py-3 font-medium">{c.categoria}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.valor}%</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatBRL(c.valor * 984)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-[color:oklch(0.42_0.15_155)]">+{(i + 1) * 0.8}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
