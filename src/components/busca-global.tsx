import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useMunicipiosData } from "@/hooks/use-observa-data";
import { formatNum } from "@/lib/format";
import { municipioPathParam, searchMunicipios } from "@/lib/municipio-url";

// Busca de município no topo de todas as páginas (atalho Ctrl+K ou /).
export function BuscaGlobal() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { data: municipios, isLoading } = useMunicipiosData();
  const results = useMemo(() => searchMunicipios(municipios, query, 12), [municipios, query]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, [contenteditable=true]");
      if (
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && !typing)
      ) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(municipio: (typeof municipios)[number]) {
    setOpen(false);
    setQuery("");
    navigate({ to: "/municipios/$id", params: { id: municipioPathParam(municipio) } });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative hidden h-9 max-w-md flex-1 items-center rounded-lg border border-border bg-card pl-9 pr-3 text-left text-sm text-muted-foreground md:flex"
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
        />
        <span className="truncate">Buscar município pelo nome ou código IBGE…</span>
        <kbd className="ml-auto hidden rounded border border-border px-1.5 text-[11px] lg:inline">
          Ctrl K
        </kbd>
      </button>
      <Button
        size="icon"
        variant="ghost"
        className="order-last h-9 w-9 md:hidden"
        aria-label="Buscar município"
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4" />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} shouldFilter={false}>
        <CommandInput
          placeholder="Nome do município, nome/UF ou código IBGE"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {query.trim() ? (
            <CommandEmpty>
              {isLoading ? "Carregando municípios…" : "Nenhum município encontrado."}
            </CommandEmpty>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {formatNum(municipios.length)} municípios com dados. Digite para buscar.
            </p>
          )}
          {results.length ? (
            <CommandGroup heading="Municípios">
              {results.map((m) => (
                <CommandItem key={m.id} value={m.id} onSelect={() => go(m)}>
                  <span className="truncate">{m.nome}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{m.uf}</span>
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                    {formatNum(m.populacao)} hab.
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </CommandDialog>
    </>
  );
}
