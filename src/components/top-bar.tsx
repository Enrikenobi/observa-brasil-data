import { Search, CalendarDays } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

// Mesma largura e respiro do <main>, para o topo alinhar com o conteúdo da página.
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-full w-full max-w-[1400px] items-center gap-3 px-4 md:px-6 lg:px-10">
        <SidebarTrigger className="-ml-2 h-9 w-9" aria-label="Abrir ou fechar o menu" />

        <span className="text-base font-bold md:hidden">
          Observa <span className="text-primary">Brasil</span>
        </span>

        <form
          role="search"
          className="relative hidden max-w-md flex-1 md:block"
          onSubmit={(e) => e.preventDefault()}
        >
          <label htmlFor="busca-global" className="sr-only">
            Buscar município, contrato ou indicador
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="busca-global"
            type="search"
            placeholder="Buscar município, contrato, indicador…"
            className="h-9 rounded-lg border-border bg-card pl-9 text-sm shadow-none"
          />
        </form>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground sm:inline-flex">
            <CalendarDays aria-hidden className="h-4 w-4" />
            Exercício <strong className="font-semibold text-foreground">2025</strong>
          </span>
          <ThemeToggle />
          <Button size="icon" variant="ghost" className="h-9 w-9 md:hidden" aria-label="Buscar">
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
