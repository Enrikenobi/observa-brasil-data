import { useState } from "react";
import { cn } from "@/lib/utils";

/** Estado de séries visíveis, para legendas clicáveis. */
export function useSeriesVisibility<K extends string>(keys: readonly K[]) {
  const [hidden, setHidden] = useState<Set<K>>(new Set());
  const toggle = (key: K) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      // Nunca esconder a última série visível.
      else if (keys.filter((k) => !next.has(k)).length > 1) next.add(key);
      return next;
    });
  return { isVisible: (key: K) => !hidden.has(key), toggle };
}

/** Legenda em botões: clique para mostrar/esconder a série. */
export function LegendToggle<K extends string>({
  items,
  isVisible,
  onToggle,
  className,
}: {
  items: Array<{ key: K; label: string; color: string; dashed?: boolean }>;
  isVisible: (key: K) => boolean;
  onToggle: (key: K) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {items.map((item) => {
        const on = isVisible(item.key);
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(item.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition",
              on
                ? "border-border bg-card text-foreground"
                : "border-dashed border-border bg-transparent text-muted-foreground line-through",
            )}
            title={on ? `Esconder ${item.label}` : `Mostrar ${item.label}`}
          >
            <span
              aria-hidden
              className="h-0.5 w-3 rounded-full"
              style={{
                background: item.dashed
                  ? `repeating-linear-gradient(90deg, ${item.color} 0 3px, transparent 3px 5px)`
                  : item.color,
                opacity: on ? 1 : 0.4,
              }}
            />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
