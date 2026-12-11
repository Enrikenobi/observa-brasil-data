import { SeverityBadge } from "@/components/severity-badge";
import { Card } from "@/components/ui/card";
import type { LuzSemaforo } from "@/lib/contas";
import { cn } from "@/lib/utils";

const borda: Record<LuzSemaforo["nivel"], string> = {
  Crítico: "border-l-destructive",
  Atenção: "border-l-warning",
  Saudável: "border-l-success",
  Info: "border-l-border",
};

/** Quatro perguntas, cada uma com resposta curta, nível (cor + ícone) e uma frase explicando. */
export function SemaforoFiscal({ luzes, className }: { luzes: LuzSemaforo[]; className?: string }) {
  return (
    <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {luzes.map((luz) => (
        <Card key={luz.id} className={cn("flex flex-col gap-2 border-l-4 p-4", borda[luz.nivel])}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-medium leading-snug text-muted-foreground">{luz.titulo}</h3>
            <SeverityBadge level={luz.nivel === "Info" ? "Info" : luz.nivel} />
          </div>
          <p className="font-numeric text-xl font-bold leading-tight text-foreground">
            {luz.valor}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{luz.frase}</p>
        </Card>
      ))}
    </div>
  );
}
