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
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="flex gap-3">
        <span aria-hidden className="mt-0.5 w-1 shrink-0 self-stretch rounded-full bg-primary" />
        <div>
          <h2 className="text-xl font-semibold leading-tight text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
