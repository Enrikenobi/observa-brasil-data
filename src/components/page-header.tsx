import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Linha curta abaixo do título (período, recorte). */
  eyebrow?: string;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold leading-tight text-foreground text-balance md:text-[1.75rem]">
          {title}
        </h1>
        {eyebrow && <p className="mt-0.5 text-sm text-muted-foreground">{eyebrow}</p>}
        {description && (
          <p className="mt-3 max-w-3xl text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
