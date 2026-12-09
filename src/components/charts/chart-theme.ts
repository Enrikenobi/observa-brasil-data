// Tema único dos gráficos (Recharts).
// As cores vêm de variáveis CSS definidas em src/styles.css, então claro/escuro
// e qualquer ajuste de marca mudam em um só lugar.

/**
 * Paleta categórica em ordem fixa (validada para daltonismo).
 * Atribua por entidade, nunca por posição de ranking, e não recicle: a partir
 * da 7ª categoria, agrupe em "Outros" (use CHART_OTHER).
 */
export const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
] as const;

/** Cor neutra para "Outros", referência ou contexto. */
export const CHART_OTHER = "var(--chart-muted)";

/** Escala sequencial (magnitude): clara → escura. */
export const SEQUENTIAL = [
  "var(--seq-1)",
  "var(--seq-2)",
  "var(--seq-3)",
  "var(--seq-4)",
  "var(--seq-5)",
  "var(--seq-6)",
  "var(--seq-7)",
] as const;

/** Cores de estado — reservadas para severidade, sempre com ícone ou rótulo. */
export const STATUS_COLORS = {
  critical: "var(--destructive)",
  warning: "var(--warning)",
  good: "var(--success)",
  info: "var(--chart-1)",
} as const;

export function seriesColor(index: number) {
  return index < SERIES_COLORS.length ? SERIES_COLORS[index] : CHART_OTHER;
}

/** Eixos discretos: sem linha nem marcas, só os rótulos. */
export const chartAxis = {
  stroke: "var(--chart-grid)",
  tick: { fill: "var(--chart-axis)", fontSize: 11 },
  tickLine: false,
  axisLine: false,
  fontSize: 11,
} as const;

/** Grade horizontal fina (para gráficos com eixo Y numérico). */
export const chartGrid = {
  stroke: "var(--chart-grid)",
  vertical: false,
} as const;

/** Grade vertical fina (para barras horizontais). */
export const chartGridVertical = {
  stroke: "var(--chart-grid)",
  horizontal: false,
} as const;

/** Tooltip com a cara de um cartão do sistema. */
export const chartTooltip = {
  cursor: { fill: "var(--muted)", opacity: 0.6, stroke: "var(--chart-axis)", strokeWidth: 1 },
  contentStyle: {
    background: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: 6,
    boxShadow: "0 4px 16px -4px rgb(0 0 0 / 0.12)",
    fontSize: 12,
    padding: "8px 10px",
  },
  labelStyle: {
    color: "var(--popover-foreground)",
    fontWeight: 600,
    marginBottom: 4,
  },
  itemStyle: {
    color: "var(--popover-foreground)",
    padding: "1px 0",
  },
} as const;

/** Cursor de linha (crosshair) para gráficos de linha/área. */
export const chartLineCursor = {
  stroke: "var(--chart-axis)",
  strokeWidth: 1,
  strokeDasharray: "3 3",
} as const;

export const chartLegend = {
  iconType: "circle" as const,
  iconSize: 8,
  wrapperStyle: { fontSize: 12, paddingTop: 8 },
};

/** Traço padrão de linhas: 2px, pontos só no hover. */
export const chartLine = {
  type: "monotone" as const,
  strokeWidth: 2,
  dot: false,
  activeDot: { r: 4, strokeWidth: 2, stroke: "var(--card)" },
};

const compact = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Ticks de eixo: separador de milhar brasileiro (750.000) e notação compacta só
 * a partir de 10 milhões (12 mi, 3,4 bi), para não confundir com a unidade do
 * gráfico (ex.: "R$ milhões").
 */
export function formatAxisNumber(value: number | string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  if (Math.abs(n) < 10_000_000) return n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return compact.format(n);
}

/** Percentual para ticks: 12 → "12%". */
export function formatAxisPercent(value: number | string) {
  const n = Number(value);
  return Number.isFinite(n) ? `${n.toLocaleString("pt-BR")}%` : String(value);
}
