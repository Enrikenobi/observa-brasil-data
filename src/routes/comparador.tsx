import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { municipios, formatBRL, formatNum, type Municipio } from "@/lib/observa-data";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip, Legend,
} from "recharts";

export const Route = createFileRoute("/comparador")({
  head: () => ({
    meta: [
      { title: "Comparador — Observa Brasil" },
      { name: "description", content: "Compare indicadores fiscais e sociais entre municípios brasileiros." },
    ],
  }),
  component: ComparadorPage,
});

function ComparadorPage() {
  const [a, setA] = useState("0001");
  const [b, setB] = useState("0002");
  const [c, setC] = useState("0003");

  const ma = municipios.find((m) => m.id === a)!;
  const mb = municipios.find((m) => m.id === b)!;
  const mc = municipios.find((m) => m.id === c)!;

  const radarData = [
    { axis: "Transparência", A: ma.transparencia, B: mb.transparencia, C: mc.transparencia },
    { axis: "Eficiência", A: ma.eficiencia, B: mb.eficiencia, C: mc.eficiencia },
    { axis: "IDH", A: ma.idh * 100, B: mb.idh * 100, C: mc.idh * 100 },
    { axis: "Receita PC", A: Math.min(100, ma.receitaPerCapita / 50), B: Math.min(100, mb.receitaPerCapita / 50), C: Math.min(100, mc.receitaPerCapita / 50) },
    { axis: "Saúde fiscal", A: 100 - Math.min(100, (ma.despesa / ma.receita) * 50), B: 100 - Math.min(100, (mb.despesa / mb.receita) * 50), C: 100 - Math.min(100, (mc.despesa / mc.receita) * 50) },
  ];

  const Sel = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-72">
        {municipios.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome} / {m.uf}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const cols = [
    { m: ma, color: "oklch(0.28 0.08 255)" },
    { m: mb, color: "oklch(0.62 0.14 200)" },
    { m: mc, color: "oklch(0.78 0.12 160)" },
  ];

  const rows = [
    { label: "UF", get: (m: Municipio) => m.uf },
    { label: "População", get: (m: Municipio) => formatNum(m.populacao) },
    { label: "Porte", get: (m: Municipio) => m.porte },
    { label: "IDH", get: (m: Municipio) => m.idh.toFixed(3) },
    { label: "Receita (R$ mi)", get: (m: Municipio) => formatBRL(m.receita) },
    { label: "Despesa (R$ mi)", get: (m: Municipio) => formatBRL(m.despesa) },
    { label: "Receita per capita", get: (m: Municipio) => `R$ ${formatNum(m.receitaPerCapita)}` },
    { label: "Transparência", get: (m: Municipio) => m.transparencia },
    { label: "Eficiência", get: (m: Municipio) => m.eficiencia },
    { label: "Status fiscal", get: (m: Municipio) => m.status },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Comparador" description="Selecione até três municípios para análise comparativa lado a lado." />

      <div className="grid gap-3 md:grid-cols-3">
        <Sel value={a} onChange={setA} />
        <Sel value={b} onChange={setB} />
        <Sel value={c} onChange={setC} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Indicador</th>
                  {cols.map((c) => (
                    <th key={c.m.id} className="px-4 py-3 text-left text-xs font-semibold">
                      <span className="block font-display text-sm" style={{ color: c.color }}>{c.m.nome}</span>
                      <span className="text-[10px] font-normal text-muted-foreground">/{c.m.uf}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-t border-border">
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.label}</td>
                    {cols.map((c) => (
                      <td key={c.m.id} className="px-4 py-2.5 font-medium tabular-nums">{r.get(c.m)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader><CardTitle className="font-display text-base">Radar comparativo</CardTitle></CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              <ResponsiveContainer>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="oklch(0.91 0.01 240)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "oklch(0.52 0.02 250)" }} />
                  <PolarRadiusAxis tick={{ fontSize: 10 }} angle={90} />
                  <Radar name={ma.nome} dataKey="A" stroke="oklch(0.28 0.08 255)" fill="oklch(0.28 0.08 255)" fillOpacity={0.25} />
                  <Radar name={mb.nome} dataKey="B" stroke="oklch(0.62 0.14 200)" fill="oklch(0.62 0.14 200)" fillOpacity={0.2} />
                  <Radar name={mc.nome} dataKey="C" stroke="oklch(0.78 0.12 160)" fill="oklch(0.78 0.12 160)" fillOpacity={0.2} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.91 0.01 240)", fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
