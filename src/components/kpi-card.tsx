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
}: {
  label: string;
  value: string;
  delta?: { value: string; positive?: boolean };
  icon?: LucideIcon;
  hint?: string;
}) {
  return (
    <Card className="p-4 md:p-5 gap-2">
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        {Icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-secondary text-primary">
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="font-display text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
        {value}
      </div>
      <div className="flex items-center justify-between text-xs">
        {delta ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums",
              delta.positive
                ? "bg-[color:oklch(0.95_0.05_155)] text-[color:oklch(0.42_0.15_155)]"
                : "bg-[color:oklch(0.96_0.04_27)] text-[color:oklch(0.5_0.2_27)]",
            )}
          >
            {delta.positive ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {delta.value}
          </span>
        ) : (
          <span />
        )}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  );
}
