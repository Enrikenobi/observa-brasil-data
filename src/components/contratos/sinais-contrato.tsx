import { Link } from "@tanstack/react-router";
import { ExternalLink, Info } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { FichaFornecedor, SinalContrato } from "@/lib/api/contracts-sinais";
import {
  etiquetasContrato,
  etiquetasFornecedor,
  linkCompraPncp,
  linkContratoPncp,
} from "@/lib/contratos-pncp";

/**
 * Etiquetas de sinais de alerta de um contrato. Cor de aviso neutra (nunca vermelho), e cada
 * etiqueta abre a explicação: o que foi declarado, por que pode ser normal e a fonte.
 */
export function EtiquetasSinais({
  sinal,
  contrato,
  ficha,
}: {
  sinal: SinalContrato | null;
  contrato?: { data?: string | null; valor: number };
  ficha?: FichaFornecedor | null;
}) {
  const etiquetas = [
    ...etiquetasContrato(sinal),
    ...(contrato ? etiquetasFornecedor(contrato, ficha) : []),
  ];
  if (etiquetas.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {etiquetas.map((e) => (
        <Popover key={e.chave}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex min-h-7 items-center gap-1 rounded-full border border-warning/40 bg-warning/12 px-2 py-0.5 text-xs font-medium text-warning-ink hover:bg-warning/20 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Info aria-hidden className="h-3 w-3" />
              {e.rotulo}
            </button>
          </PopoverTrigger>
          <PopoverContent className="flex w-80 flex-col gap-2 text-sm leading-relaxed">
            <p>{e.explicacao}</p>
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">Por que isso pode ser normal: </span>
              {e.normal}
            </p>
            <p className="text-xs text-muted-foreground">
              Fonte: {e.fonte}. Um sinal de alerta indica onde vale olhar com atenção, não uma
              irregularidade.{" "}
              <Link
                to="/metodologia"
                hash="sinais"
                className="text-primary underline-offset-4 hover:underline"
              >
                Como calculamos
              </Link>
            </p>
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}

/** Links para o PNCP: o contrato (valor contratado) e a contratação (edital, dispensa etc.). */
export function LinksPncp({ pncp, sinal }: { pncp?: string | null; sinal: SinalContrato | null }) {
  const contrato = linkContratoPncp(sinal?.contrato ?? pncp);
  const compra = linkCompraPncp(pncp);
  const classe =
    "inline-flex min-h-8 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline";
  if (!contrato && !compra) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3">
      {contrato && (
        <a href={contrato} target="_blank" rel="noopener noreferrer" className={classe}>
          Contrato no PNCP <ExternalLink aria-hidden className="h-3 w-3" />
        </a>
      )}
      {compra && (
        <a href={compra} target="_blank" rel="noopener noreferrer" className={classe}>
          {contrato ? "Contratação" : "Ver no PNCP"}{" "}
          <ExternalLink aria-hidden className="h-3 w-3" />
        </a>
      )}
    </span>
  );
}
