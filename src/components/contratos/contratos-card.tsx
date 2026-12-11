import { ExternalLink } from "lucide-react";

import { BarList } from "@/components/charts/bar-list";
import { Card } from "@/components/ui/card";
import type { ContratosPncp } from "@/lib/api/contracts-v2";
import { formatarDocumento, fraseConcentracao, linkCompraPncp } from "@/lib/contratos-pncp";
import { formatReais } from "@/lib/format";

/** Para quem a prefeitura paga: maiores fornecedores e maiores contratos publicados no PNCP. */
export function ContratosCard({ dados }: { dados: ContratosPncp }) {
  const frase = fraseConcentracao(
    dados.concentracaoTop1,
    dados.concentracaoTop5,
    dados.fornecedoresQtd,
  );
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5 lg:col-span-2">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold">Para quem a prefeitura pagou em {dados.ano}</h3>
        <p className="text-sm text-muted-foreground">
          {dados.quantidade.toLocaleString("pt-BR")} contratos publicados no PNCP, somando{" "}
          {formatReais(dados.valor)}.
        </p>
      </div>
      {frase && (
        <p className="rounded-lg bg-muted/60 p-3 text-sm leading-relaxed text-foreground">
          {frase}
        </p>
      )}
      {/* min-w-0: sem ele, nome longo de fornecedor alarga a coluna e estoura a tela do celular. */}
      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium text-muted-foreground">Maiores fornecedores</h4>
          <BarList
            items={dados.fornecedores.slice(0, 8).map((f) => ({
              label: `${f.nome}${f.ni ? ` · ${formatarDocumento(f.ni)}` : ""}`,
              value: f.valor,
            }))}
            format={formatReais}
            ariaLabel="Maiores fornecedores da prefeitura"
          />
        </div>
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium text-muted-foreground">Maiores contratos</h4>
          <ul className="flex flex-col divide-y divide-border">
            {dados.maiores.slice(0, 5).map((c) => {
              const link = linkCompraPncp(c.pncp);
              return (
                <li
                  key={`${c.pncp}-${c.data}-${c.valor}`}
                  className="flex flex-col gap-0.5 py-2 text-sm"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-numeric font-bold">{formatReais(c.valor)}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {c.data.split("-").reverse().join("/")}
                    </span>
                  </div>
                  {c.suspeito && (
                    <span className="text-xs text-muted-foreground">
                      A conferir: desproporcional à receita, provável erro de digitação; fora da
                      soma
                    </span>
                  )}
                  <p className="font-medium">{c.fornecedor}</p>
                  <p className="line-clamp-2 text-muted-foreground">{c.objeto}</p>
                  {link && (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 self-start text-xs text-primary underline-offset-4 hover:underline"
                    >
                      Ver no PNCP <ExternalLink aria-hidden className="h-3 w-3" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Fonte: PNCP. Cidades com até 20 mil habitantes têm até 2027 para publicar tudo lá.
        Fornecedor pessoa física aparece com o CPF mascarado.
      </p>
    </Card>
  );
}
