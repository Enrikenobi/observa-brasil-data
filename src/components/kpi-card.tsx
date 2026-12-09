import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  delta,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: string;
  /** `positive` indica se a variação é boa (verde) ou ruim (vermelho), não o sinal. */
  delta?: { value: string; positive?: boolean };
  icon?: LucideIcon;
  hint?: string;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-2 p-4 md:p-5", className)}>
      <div className="flex items-center gap-1.5">
        {Icon && <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        <span className="eyebrow line-clamp-2 break-words !text-[10px] !tracking-[0.04em] sm:truncate sm:!text-[11px] sm:!tracking-[0.08em]">
          {label}
        </span>
      </div>
      <div
        className={cn(
          "font-numeric font-semibold leading-none text-foreground break-words",
          value.length > 13
            ? "text-lg sm:text-xl md:text-2xl"
            : "text-xl sm:text-2xl md:text-[2rem]",
        )}
      >
        {value}
      </div>
      {(delta || hint) && (
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-semibold tabular-nums",
                delta.positive ? "text-success" : "text-destructive",
              )}
            >
              {delta.positive ? (
                <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownRight aria-hidden className="h-3.5 w-3.5" />
              )}
              {delta.value}
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      )}
    </Card>
  );
}
