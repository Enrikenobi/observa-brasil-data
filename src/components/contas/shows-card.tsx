import { ExternalLink } from "lucide-react";

import { BarList } from "@/components/charts/bar-list";
import { Card } from "@/components/ui/card";
import type { ShowsMunicipio } from "@/lib/api/contracts-v2";
import { formatReais } from "@/lib/format";
import { funcoesAbaixoDeShows, linkPncp } from "@/lib/shows";

/** Shows contratados pela prefeitura (PNCP), com os maiores contratos e o link de cada um. */
export function ShowsCard({
  shows,
  exercicio,
  despesasAno,
}: {
  shows: ShowsMunicipio;
  exercicio: number;
  /** Despesa por função no exercício, em R$ milhões. */
  despesasAno: Record<string, number>;
}) {
  const doAno = shows.totais.find((t) => t.ano === exercicio);
  const abaixo = doAno ? funcoesAbaixoDeShows(doAno.valor / 1e6, despesasAno) : [];
  const saude = despesasAno["Saúde"];
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h3 className="text-base font-semibold">Shows contratados</h3>
      {shows.totais.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma contratação de show publicada no PNCP desde 2024. Cidades com até 20 mil
          habitantes têm até 2027 para publicar tudo lá.
        </p>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-foreground">
            {doAno
              ? `Em ${exercicio} a prefeitura publicou ${doAno.quantidade} ${doAno.quantidade === 1 ? "contratação" : "contratações"} de shows, somando ${formatReais(doAno.valor)}`
              : `Nenhum show publicado em ${exercicio}`}
            {doAno && saude
              ? ` (${((doAno.valor / 1e6 / saude) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do gasto com saúde)`
              : ""}
            .
            {abaixo.length > 0 &&
              ` Foi mais do que a prefeitura gastou no ano inteiro com ${abaixo.join(", ").toLowerCase()}.`}
          </p>
          <BarList
            sort={false}
            items={[...shows.totais]
              .reverse()
              .map((t) => ({ label: String(t.ano), value: t.valor }))}
            format={formatReais}
            ariaLabel="Shows por ano"
          />
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-medium text-muted-foreground">Maiores contratos</h4>
            <ul className="flex flex-col divide-y divide-border">
              {shows.contratos.slice(0, 5).map((c) => {
                const link = linkPncp(c.pncp);
                return (
                  <li key={`${c.pncp}-${c.data}`} className="flex flex-col gap-0.5 py-2 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-numeric font-bold">
                        {formatReais(c.valor)}
                        {c.suspeito && (
                          <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">
                            valor fora do padrão, fora da soma
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {c.data.split("-").reverse().join("/")}
                      </span>
                    </div>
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
        </>
      )}
    </Card>
  );
}
