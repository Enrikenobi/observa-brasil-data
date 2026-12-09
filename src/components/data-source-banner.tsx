import { AlertTriangle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useObservaDataSource } from "@/hooks/use-observa-data";

// Aviso global sempre que os números exibidos não vêm da API real.
// Evita que dados fictícios sejam confundidos com dados oficiais.
export function DataSourceBanner() {
  const { retry, source } = useObservaDataSource();

  if (source.kind === "api") {
    // O snapshot do ETL lista em metadata.camposSimulados o que ainda não tem
    // fonte oficial. Remover este aviso só quando essa lista ficar vazia.
    const simulated = source.simulatedFields;
    if (simulated && simulated.length === 0) return null;
    return (
      <div
        role="status"
        className="flex flex-wrap items-center gap-2 border-b border-border bg-muted px-4 py-2 text-xs text-muted-foreground md:px-6 lg:px-8"
      >
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="flex-1">
          {simulated
            ? `População, PIB, receitas, despesas e FPM vêm do IBGE, do SICONFI e do Tesouro${
                source.fiscalYear ? ` (exercício ${source.fiscalYear})` : ""
              }. Ainda sem fonte oficial, simulados ou ausentes: ${simulated.join(", ")}.`
            : "Receitas, despesas e contratos vêm da API. PIB, indicadores sociais, score e alertas derivados ainda são simulados e não devem ser usados em análises."}
        </span>
      </div>
    );
  }

  if (source.isPending) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center gap-2 border-b border-border bg-muted px-4 py-2 text-xs text-muted-foreground md:px-6 lg:px-8"
      >
        <RefreshCw className="h-4 w-4 shrink-0 animate-spin" />
        <span className="flex-1">Carregando dados públicos oficiais…</span>
      </div>
    );
  }

  const isFallback = source.isFallback;

  return (
    <div
      role="status"
      className={
        isFallback
          ? "flex flex-wrap items-center gap-2 border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive md:px-6 lg:px-8"
          : "flex flex-wrap items-center gap-2 border-b border-border bg-muted px-4 py-2 text-xs text-muted-foreground md:px-6 lg:px-8"
      }
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span className="flex-1">
        {isFallback
          ? `${source.label}. Os números exibidos são fictícios e não devem ser usados em análises.`
          : "Demonstração: todos os números desta plataforma são fictícios."}
      </span>
      {isFallback && (
        <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5" onClick={retry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Tentar a API novamente
        </Button>
      )}
    </div>
  );
}
