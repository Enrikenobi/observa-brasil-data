import type { ReactNode } from "react";

type Entry = {
  name?: string | number;
  value?: number | string | Array<number | string>;
  color?: string;
  fill?: string;
  stroke?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown> & { fill?: string };
};

type Formatter = (
  value: Entry["value"],
  name: Entry["name"],
  entry: Entry,
  index: number,
  payload: Entry[],
) => ReactNode | [ReactNode, ReactNode];

/**
 * Tooltip padrão dos gráficos: cartão do tema, marcador da cor da série,
 * valores em fonte mono. Respeita `formatter`/`labelFormatter` do <Tooltip>.
 */
export function ChartTooltipContent({
  active,
  payload,
  label,
  formatter,
  labelFormatter,
}: {
  active?: boolean;
  payload?: Entry[];
  label?: ReactNode;
  formatter?: Formatter;
  labelFormatter?: (label: ReactNode, payload: Entry[]) => ReactNode;
}) {
  if (!active || !payload?.length) return null;
  const title = labelFormatter ? labelFormatter(label, payload) : label;

  return (
    <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-[var(--shadow-card)]">
      {title !== undefined && title !== "" && <div className="mb-1.5 font-semibold">{title}</div>}
      <ul className="space-y-1">
        {payload.map((entry, index) => {
          const formatted = formatter
            ? formatter(entry.value, entry.name, entry, index, payload)
            : entry.value;
          const [value, name] = Array.isArray(formatted)
            ? (formatted as [ReactNode, ReactNode])
            : [formatted as ReactNode, entry.name];
          const color = entry.color || entry.stroke || entry.fill || entry.payload?.fill;
          return (
            <li
              key={`${entry.dataKey ?? index}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: color }}
                />
                {name}
              </span>
              <span className="font-numeric font-bold text-foreground">{value}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
