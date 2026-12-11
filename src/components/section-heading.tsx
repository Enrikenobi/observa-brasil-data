import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Título de seção com a barra de destaque à esquerda. */
export function SectionHeading({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    // No celular a ação desce para baixo do título, em vez de espremer o texto ao lado.
    <div
      className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}
    >
      <div className="flex gap-3">
        <span aria-hidden className="mt-0.5 w-1 shrink-0 self-stretch rounded-full bg-primary" />
        <div>
          <h2 className="text-xl font-semibold leading-tight text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0 pl-4 sm:pl-0">{action}</div>}
    </div>
  );
}
