import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function ChartCard({
  title,
  description,
  action,
  children,
  className,
  source,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Nota de rodapé com a fonte dos dados, como em gráficos de jornal. */
  source?: ReactNode;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col gap-4 p-4 md:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-snug text-foreground text-balance">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
      {source && (
        <p className="border-t border-border pt-2 text-[0.6875rem] text-muted-foreground">
          {source}
        </p>
      )}
    </Card>
  );
}
