import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { EmendasLista } from "@/components/contas/emendas-lista";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmendasMunicipio } from "@/hooks/use-observa-data";
import type { EmendaAno } from "@/lib/api/contracts-v2";
import { ROTULO_TIPO_AUTOR, type EmendasMunicipio } from "@/lib/api/contracts-emendas";
import { formatReais } from "@/lib/format";
import { cn } from "@/lib/utils";

const MOSTRAR = 10;

type AnoEmendas = EmendasMunicipio["anos"][number];

function Autores({ ano }: { ano: AnoEmendas }) {
  const [todos, setTodos] = useState(false);
  const lista = todos ? ano.autores : ano.autores.slice(0, MOSTRAR);
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-3">
      <ol className="flex flex-col divide-y divide-border">
        {lista.map(([codigo, nome, tipo, valor, pix]) => (
          <li key={codigo} className="flex items-baseline justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              {tipo === "relator" || tipo === "sem_autor" ? (
                <span className="text-foreground">{nome}</span>
              ) : (
                <Link
                  to="/emendas/$codigo"
                  params={{ codigo }}
                  className="break-words text-primary underline-offset-4 hover:underline"
                >
                  {nome}
                </Link>
              )}
              <span className="block text-xs text-muted-foreground">
                {ROTULO_TIPO_AUTOR[tipo]}
                {pix > 0 && ` · ${pix >= valor ? "tudo" : formatReais(pix)} como emenda Pix`}
              </span>
            </span>
            <span className="font-numeric shrink-0 text-[0.8125rem] font-bold">
              {formatReais(valor)}
            </span>
          </li>
        ))}
      </ol>
      {ano.autores.length > MOSTRAR && (
        <button
          type="button"
          onClick={() => setTodos((v) => !v)}
          className="min-h-10 self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {todos ? "Mostrar menos" : `Ver todos os ${ano.autores.length}`}
        </button>
      )}
    </div>
  );
}

/**
 * Emendas pagas à prefeitura por ano, com quem mandou: tocar no ano abre a lista de
 * deputados, senadores, bancadas e comissões (Portal da Transparência). Sem o arquivo
 * de autores, volta para os totais do Tesouro Transparente.
 */
export function EmendasPorAutor({
  municipioId,
  populacao,
  emendasTesouro,
  anoReferencia,
}: {
  municipioId: string;
  populacao?: number;
  emendasTesouro: EmendaAno[];
  anoReferencia?: number;
}) {
  const { data, disponivel, isLoading, error } = useEmendasMunicipio(municipioId);
  const [aberto, setAberto] = useState<number | null>(null);

  if (disponivel && isLoading) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (!disponivel || error || !data) {
    return (
      <EmendasLista emendas={emendasTesouro} populacao={populacao} anoReferencia={anoReferencia} />
    );
  }

  const anoAtual = new Date().getFullYear();
  const anos = data.anos.slice(0, 6);
  if (!anos.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma emenda parlamentar paga à prefeitura nos anos disponíveis.
      </p>
    );
  }
  const ultimo = anos.find((a) => a.ano < anoAtual) ?? anos[0];
  const porHabitante = populacao ? ultimo.total / populacao : null;
  const maior = Math.max(...anos.map((a) => a.total), 0);
  const quantos = ultimo.autores.filter((a) => a[2] === "parlamentar").length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-foreground">
        Em {ultimo.ano} a prefeitura recebeu {formatReais(ultimo.total)} em emendas
        {porHabitante !== null &&
          ` (R$ ${porHabitante.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} por habitante)`}
        {quantos > 0 &&
          `, de ${quantos} ${quantos === 1 ? "deputado ou senador" : "deputados e senadores"}`}
        .{" "}
        {ultimo.pix > 0 &&
          `${formatReais(ultimo.pix)} vieram como "emenda Pix", que cai direto no caixa sem convênio.`}
      </p>
      <p className="text-xs text-muted-foreground">Toque num ano para ver quem mandou.</p>
      <ul className="flex flex-col gap-1" aria-label="Emendas pagas por ano">
        {anos.map((a) => {
          const pct = maior > 0 ? Math.max(0, (a.total / maior) * 100) : 0;
          const ativo = aberto === a.ano;
          const id = `emendas-${a.ano}`;
          return (
            <li key={a.ano} className="flex flex-col gap-2">
              <button
                type="button"
                aria-expanded={ativo}
                aria-controls={id}
                onClick={() => setAberto(ativo ? null : a.ano)}
                className={cn(
                  "grid min-h-11 grid-cols-[minmax(0,1fr)] gap-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60",
                  ativo && "bg-muted/60",
                )}
              >
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex items-center gap-1 text-foreground">
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        "h-4 w-4 text-muted-foreground transition-transform",
                        ativo && "rotate-180",
                      )}
                    />
                    {a.ano}
                    {a.ano >= anoAtual && " (parcial)"}
                  </span>
                  <span className="font-numeric shrink-0 text-[0.8125rem] font-bold">
                    {formatReais(a.total)}
                  </span>
                </span>
                <span className="h-2 w-full rounded-full bg-muted" aria-hidden>
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${pct}%`, background: "var(--chart-1)" }}
                  />
                </span>
              </button>
              {ativo && (
                <div id={id}>
                  <Autores ano={a} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Pagamentos à prefeitura e aos fundos municipais (como o de saúde), pelo ano do pagamento.
        Fonte: Portal da Transparência.{" "}
        <Link to="/emendas" className="text-primary underline-offset-4 hover:underline">
          Ranking nacional
        </Link>
      </p>
    </div>
  );
}
