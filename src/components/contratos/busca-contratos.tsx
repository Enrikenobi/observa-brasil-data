import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buscarContratosFn } from "@/lib/api/busca-contratos.functions";
import {
  buscaContratosFiltroSchema,
  filtroDoTexto,
  type BuscaContratosFiltro,
  type ContratoEncontrado,
} from "@/lib/busca-contratos";
import { formatarDocumento, linkCompraPncp } from "@/lib/contratos-pncp";
import { formatNum, formatReais } from "@/lib/format";
import { municipioPathParam } from "@/lib/municipio-url";

const UFS =
  "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
const POR_PAGINA = 30;

export interface BuscaContratosParams {
  busca?: string;
  uf?: string;
  pagina?: number;
}

function ContratoItem({
  c,
  onFornecedor,
}: {
  c: ContratoEncontrado;
  onFornecedor: (ni: string) => void;
}) {
  const link = linkCompraPncp(c.compra);
  const ehCnpj = /^\d{14}$/.test(c.fornecedorNi);
  return (
    <li>
      <Card className="flex flex-col gap-2 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-semibold">{c.fornecedor}</span>
          <span className="font-numeric text-lg font-bold text-primary">
            {formatReais(c.valor)}
          </span>
        </div>
        {c.suspeito && (
          <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400">
            <AlertTriangle aria-hidden className="h-4 w-4" />
            Valor fora do padrão: desproporcional à receita da prefeitura, provável erro de
            digitação. Fica fora do total.
          </p>
        )}
        <p className="text-sm leading-relaxed">{c.objeto || "Sem descrição do objeto."}</p>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <Link
            to="/municipios/$id"
            params={{ id: municipioPathParam({ id: c.ibge, nome: c.municipio }) }}
            className="text-primary underline-offset-4 hover:underline"
          >
            {c.municipio}/{c.uf}
          </Link>
          {c.data && <span>{c.data.split("-").reverse().join("/")}</span>}
          {c.categoria && <span>{c.categoria}</span>}
          {ehCnpj ? (
            <button
              type="button"
              onClick={() => onFornecedor(c.fornecedorNi)}
              className="text-primary underline-offset-4 hover:underline"
            >
              CNPJ {formatarDocumento(c.fornecedorNi)}
            </button>
          ) : (
            <span>CPF {c.fornecedorNi}</span>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
            >
              Ver no PNCP <ExternalLink aria-hidden className="h-3.5 w-3.5" />
            </a>
          )}
        </p>
      </Card>
    </li>
  );
}

/** Busca em todos os contratos das prefeituras (banco), por palavra, CNPJ e estado. */
export function BuscaContratos({
  params,
  onChange,
}: {
  params: BuscaContratosParams;
  onChange: (params: BuscaContratosParams) => void;
}) {
  const [texto, setTexto] = useState(params.busca ?? "");
  useEffect(() => setTexto(params.busca ?? ""), [params.busca]);

  const filtro: BuscaContratosFiltro | null = (() => {
    if (!params.busca) return null;
    const parsed = buscaContratosFiltroSchema.safeParse({
      ...filtroDoTexto(params.busca),
      uf: params.uf,
      pagina: params.pagina,
    });
    return parsed.success ? parsed.data : null;
  })();

  const query = useQuery({
    queryKey: ["busca-contratos", filtro],
    queryFn: () => buscarContratosFn({ data: filtro as BuscaContratosFiltro }),
    enabled: filtro != null,
    staleTime: 10 * 60 * 1000,
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onChange({ busca: texto.trim() || undefined, uf: params.uf, pagina: undefined });
  };
  const pagina = params.pagina ?? 1;
  const r = query.data;
  const paginas = r ? Math.min(100, Math.ceil((r.total + r.suspeitos) / POR_PAGINA)) : 0;

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div>
        <h2 className="text-lg font-semibold">Buscar em todos os contratos</h2>
        <p className="text-sm text-muted-foreground">
          Procure por palavra do objeto (ex.: asfalto, merenda, show), nome da empresa ou CNPJ, em
          qualquer cidade.
        </p>
      </div>
      <form onSubmit={enviar} className="flex flex-col gap-2 md:flex-row">
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Palavra, empresa ou CNPJ"
          aria-label="Buscar contratos"
          className="h-10 md:flex-1"
        />
        <Select
          value={params.uf ?? "todas"}
          onValueChange={(uf) =>
            onChange({ ...params, uf: uf === "todas" ? undefined : uf, pagina: undefined })
          }
        >
          <SelectTrigger className="h-10 w-full md:w-40" aria-label="Estado da busca">
            <SelectValue placeholder="UF" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Brasil inteiro</SelectItem>
            {UFS.map((u) => (
              <SelectItem key={u} value={u}>
                {u}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" className="h-10">
          <Search aria-hidden className="h-4 w-4" /> Buscar
        </Button>
      </form>

      {params.busca && !filtro && (
        <p className="text-sm text-muted-foreground">
          Digite pelo menos 3 letras ou um CNPJ completo.
        </p>
      )}
      {query.isFetching && <p className="text-sm text-muted-foreground">Buscando…</p>}
      {query.error && (
        <p className="text-sm text-destructive">A busca falhou. Tente de novo em instantes.</p>
      )}
      {r && !r.disponivel && (
        <p className="text-sm text-muted-foreground">A busca completa ainda não está ligada.</p>
      )}
      {r?.disponivel && !query.isFetching && (
        <>
          <p className="text-sm">
            {r.total === 0 ? (
              "Nenhum contrato encontrado."
            ) : (
              <>
                <strong>{formatNum(r.total)}</strong> {r.total === 1 ? "contrato" : "contratos"},
                somando <strong>{formatReais(r.valor)}</strong>, em {formatNum(r.municipios)}{" "}
                {r.municipios === 1 ? "prefeitura" : "prefeituras"}.
              </>
            )}
            {r.suspeitos > 0 &&
              ` ${formatNum(r.suspeitos)} com valor desproporcional à receita da cidade ficaram fora da soma (valor fora do padrão).`}
          </p>
          <ol className="flex flex-col gap-3">
            {r.itens.map((c) => (
              <ContratoItem
                key={c.id}
                c={c}
                onFornecedor={(ni) => onChange({ busca: ni, uf: params.uf, pagina: undefined })}
              />
            ))}
          </ol>
          {paginas > 1 && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <Button
                variant="outline"
                disabled={pagina <= 1}
                onClick={() => onChange({ ...params, pagina: pagina - 1 })}
              >
                Anterior
              </Button>
              <span className="text-muted-foreground">
                Página {pagina} de {formatNum(paginas)}
              </span>
              <Button
                variant="outline"
                disabled={pagina >= paginas}
                onClick={() => onChange({ ...params, pagina: pagina + 1 })}
              >
                Próxima
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
