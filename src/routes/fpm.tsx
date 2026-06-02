import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { ChartCard } from "@/components/chart-card";
import { KpiCard } from "@/components/kpi-card";
import { Coins } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { fpmSerie, formatBRL } from "@/lib/observa-data";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/fpm")({
  head: () => ({
    meta: [
      { title: "FPM — Observa Brasil" },
      { name: "description", content: "Fundo de Participação dos Municípios: série histórica e repasses." },
    ],
  }),
  component: FpmPage,
});

function FpmPage() {
  const total = fpmSerie.reduce((s, x) => s + x.fpm, 0);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="FPM" description="Fundo de Participação dos Municípios — evolução dos repasses." />

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Repasse total 2025" value={formatBRL(total)} delta={{ value: "+3,2%", positive: true }} icon={Coins} hint="acumulado anual" />
        <KpiCard label="Média mensal" value={formatBRL(total / 12)} icon={Coins} />
        <KpiCard label="Maior repasse" value="Dezembro" hint={formatBRL(Math.max(...fpmSerie.map((x) => x.fpm)))} icon={Coins} />
      </div>

      <ChartCard title="Série histórica" description="Repasses mensais (R$ milhões)">
        <div className="h-80 w-full">
          <ResponsiveContainer>
            <LineChart data={fpmSerie} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.01 240)" />
              <XAxis dataKey="mes" stroke="oklch(0.52 0.02 250)" fontSize={11} />
              <YAxis stroke="oklch(0.52 0.02 250)" fontSize={11} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="fpm" name="FPM bruto" stroke="oklch(0.28 0.08 255)" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="fpmAjustado" name="FPM líquido" stroke="oklch(0.62 0.14 200)" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Mês</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">FPM bruto</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">FPM líquido</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">Retenção</th>
            </tr>
          </thead>
          <tbody>
            {fpmSerie.map((r) => (
              <tr key={r.mes} className="border-t border-border">
                <td className="px-4 py-2.5 font-medium">{r.mes}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatBRL(r.fpm)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatBRL(r.fpmAjustado)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatBRL(r.fpm - r.fpmAjustado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
