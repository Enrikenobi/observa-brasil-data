import { BarList } from "@/components/charts/bar-list";
import type { EmendaAno } from "@/lib/api/contracts-v2";
import { formatReais } from "@/lib/format";

/** Emendas parlamentares pagas por ano (Tesouro Transparente). */
export function EmendasLista({
  emendas,
  populacao,
  anoReferencia,
}: {
  emendas: EmendaAno[];
  populacao?: number;
  /** Último ano completo; anos depois dele aparecem como parciais. */
  anoReferencia?: number;
}) {
  const anos = [...emendas].sort((a, b) => b.ano - a.ano).slice(0, 6);
  if (!anos.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma emenda parlamentar paga nos anos disponíveis.
      </p>
    );
  }
  const ultimo = anos.find((e) => anoReferencia === undefined || e.ano <= anoReferencia) ?? anos[0];
  const rotulo = (ano: number) =>
    anoReferencia !== undefined && ano > anoReferencia ? `${ano} (parcial)` : String(ano);
  const porHabitante = populacao ? ultimo.total / populacao : null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-foreground">
        Em {ultimo.ano} deputados e senadores mandaram {formatReais(ultimo.total)}
        {porHabitante !== null &&
          ` (R$ ${porHabitante.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} por habitante)`}
        .{" "}
        {ultimo.especial > 0 &&
          `${formatReais(ultimo.especial)} vieram como "emenda Pix", que cai direto no caixa sem convênio.`}
      </p>
      <BarList
        sort={false}
        items={anos.map((e) => ({ label: rotulo(e.ano), value: e.total }))}
        format={formatReais}
        ariaLabel="Emendas pagas por ano"
      />
    </div>
  );
}
