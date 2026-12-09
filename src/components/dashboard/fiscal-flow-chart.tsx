import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartCard } from "@/components/chart-card";
import {
  chartAxis,
  chartGrid,
  chartLine,
  chartLineCursor,
  chartTooltip,
  formatAxisNumber,
} from "@/components/charts/chart-theme";
import { LegendToggle, useSeriesVisibility } from "@/components/charts/legend-toggle";
import { SegmentedControl } from "@/components/segmented-control";
import { formatBRL } from "@/lib/format";

type Point = { mes: string; receita: number; despesa: number };
type View = "fluxo" | "saldo";

const SERIES = [
  { key: "receita", label: "Receita", color: "var(--chart-1)" },
  { key: "despesa", label: "Despesa", color: "var(--chart-2)" },
] as const;

const mi = (v: number) => `${formatBRL(v)} mi`;

/** Receita × despesa (mensal ou anual) com alternância para o saldo (superávit/déficit). */
export function FiscalFlowChart({ data, className }: { data: Point[]; className?: string }) {
  const [view, setView] = useState<View>("fluxo");
  const series = useSeriesVisibility(SERIES.map((s) => s.key));
  const saldo = data.map((d) => ({ mes: d.mes, saldo: d.receita - d.despesa }));
  const deficits = saldo.filter((d) => d.saldo < 0).length;
  // O snapshot de dados públicos traz anos ("2024"); o mock traz meses.
  const annual = data.length > 0 && data.every((d) => /^\d{4}$/.test(d.mes));
  const period = annual
    ? { plural: "anos", singular: "ano", serie: "Série anual" }
    : { plural: "meses", singular: "mês", serie: "Série mensal" };

  if (data.length === 0) {
    return (
      <ChartCard
        className={className}
        title="Receita e despesa"
        description="Série consolidada dos municípios monitorados"
      >
        <div className="flex h-64 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border text-center md:h-72">
          <p className="text-sm font-medium">Série histórica ainda indisponível</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Os dados públicos atuais não cobrem todos os municípios no mesmo período. A série
            aparece aqui assim que houver anos completos.
          </p>
        </div>
      </ChartCard>
    );
  }

  return (
    <ChartCard
      className={className}
      title={view === "fluxo" ? "Receita e despesa" : annual ? "Saldo anual" : "Saldo mensal"}
      description={
        view === "fluxo"
          ? `${period.serie} consolidada (R$ milhões)`
          : `Receita menos despesa · ${deficits} ${deficits === 1 ? period.singular : period.plural} com déficit`
      }
      action={
        <SegmentedControl
          ariaLabel="Visualização do fluxo fiscal"
          value={view}
          onChange={setView}
          options={[
            { value: "fluxo", label: "Fluxo" },
            { value: "saldo", label: "Saldo" },
          ]}
        />
      }
    >
      {view === "fluxo" ? (
        <>
          <LegendToggle
            className="mb-3"
            items={SERIES.map((s) => ({ ...s }))}
            isVisible={series.isVisible}
            onToggle={series.toggle}
          />
          <div className="h-64 w-full md:h-72">
            <ResponsiveContainer>
              <LineChart
                data={data}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                accessibilityLayer
              >
                <CartesianGrid {...chartGrid} />
                <XAxis {...chartAxis} dataKey="mes" interval="preserveStartEnd" />
                <YAxis {...chartAxis} width={48} tickFormatter={formatAxisNumber} />
                <Tooltip
                  {...chartTooltip}
                  cursor={chartLineCursor}
                  formatter={(v) => mi(Number(v))}
                />
                {SERIES.map((s) =>
                  series.isVisible(s.key) ? (
                    <Line
                      key={s.key}
                      {...chartLine}
                      dataKey={s.key}
                      stroke={s.color}
                      name={s.label}
                    />
                  ) : null,
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-chart-1" /> Superávit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-chart-4" /> Déficit
            </span>
          </div>
          <div className="h-64 w-full md:h-72">
            <ResponsiveContainer>
              <BarChart
                data={saldo}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                accessibilityLayer
              >
                <CartesianGrid {...chartGrid} />
                <XAxis {...chartAxis} dataKey="mes" interval="preserveStartEnd" />
                <YAxis {...chartAxis} width={48} tickFormatter={formatAxisNumber} />
                <ReferenceLine y={0} stroke="var(--chart-axis)" />
                <Tooltip
                  {...chartTooltip}
                  formatter={(v) => [mi(Number(v)), Number(v) >= 0 ? "Superávit" : "Déficit"]}
                />
                <Bar dataKey="saldo" name="Saldo" radius={[4, 4, 4, 4]} maxBarSize={28}>
                  {saldo.map((d) => (
                    <Cell key={d.mes} fill={d.saldo >= 0 ? "var(--chart-1)" : "var(--chart-4)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </ChartCard>
  );
}
