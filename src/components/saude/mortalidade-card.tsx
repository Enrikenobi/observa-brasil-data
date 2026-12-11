import { BarList } from "@/components/charts/bar-list";
import { Card } from "@/components/ui/card";
import { useMunicipiosData } from "@/hooks/use-observa-data";
import type { MortalidadeInfantil } from "@/lib/api/contracts-v2";
import { NASCIDOS_POUCOS, comparar, taxaAgregada } from "@/lib/saude";

const fmt = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Mortalidade infantil do município (DATASUS) comparada com o estado e o Brasil. */
export function MortalidadeCard({ uf, dados }: { uf: string; dados: MortalidadeInfantil }) {
  const { data: municipios } = useMunicipiosData();
  const brasil = taxaAgregada(municipios);
  const estado = taxaAgregada(municipios.filter((m) => m.uf === uf));
  const { taxa, periodo, nascidos, serie } = dados;
  const frases = [
    estado != null && taxa != null && `${comparar(taxa, estado)} a média de ${uf} (${fmt(estado)})`,
    brasil != null && taxa != null && `${comparar(taxa, brasil)} a do Brasil (${fmt(brasil)})`,
  ].filter(Boolean) as string[];
  const comparacao = frases.join(" e ");
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h3 className="text-base font-semibold">Mortalidade infantil</h3>
      {taxa == null ? (
        <p className="text-sm text-muted-foreground">Sem nascimentos registrados no período.</p>
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <span className="font-numeric text-3xl font-bold text-primary">{fmt(taxa)}</span>
            <span className="text-sm text-muted-foreground">
              óbitos de bebês com menos de 1 ano a cada mil nascidos ({periodo})
            </span>
          </div>
          <p className="text-sm leading-relaxed text-foreground">
            {comparacao && `${comparacao.charAt(0).toUpperCase()}${comparacao.slice(1)}.`}
            {nascidos < NASCIDOS_POUCOS &&
              ` Foram só ${nascidos.toLocaleString("pt-BR")} nascimentos no período: em cidade pequena um óbito a mais muda bastante a taxa.`}
          </p>
          <BarList
            sort={false}
            items={[...serie]
              .reverse()
              .filter((s) => s.taxa != null)
              .map((s) => ({
                label: `${s.ano}${s.preliminar ? " (preliminar)" : ""}`,
                value: s.taxa ?? 0,
              }))}
            format={(v) => `${fmt(v)} por mil`}
            ariaLabel="Mortalidade infantil por ano"
          />
          <p className="text-xs text-muted-foreground">
            Fonte: SIM e SINASC (DATASUS), por município de residência da mãe.
          </p>
        </>
      )}
    </Card>
  );
}
