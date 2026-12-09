import { Search, CalendarDays } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/75 md:px-5">
      <SidebarTrigger className="-ml-1" aria-label="Abrir ou fechar o menu" />

      <span className="font-display text-base font-semibold md:hidden">Observa Brasil</span>

      <form
        role="search"
        className="relative ml-2 hidden max-w-md flex-1 md:block"
        onSubmit={(e) => e.preventDefault()}
      >
        <label htmlFor="busca-global" className="sr-only">
          Buscar município, contrato ou indicador
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="busca-global"
          type="search"
          placeholder="Buscar município, contrato, indicador…"
          className="h-9 border-border bg-card pl-8 text-sm shadow-none"
        />
      </form>

      <div className="ml-auto flex items-center gap-1.5 md:gap-2">
        <span className="hidden items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground sm:inline-flex">
          <CalendarDays aria-hidden className="h-3.5 w-3.5" />
          Exercício <strong className="font-semibold text-foreground">2025</strong>
        </span>
        <ThemeToggle />
        <Button size="icon" variant="ghost" className="md:hidden" aria-label="Buscar">
          <Search className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
