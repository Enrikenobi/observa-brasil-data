// Contratos da prefeitura no PNCP: frases e links. Funções puras, testadas em contratos-pncp.test.ts.

import type { SinaisMunicipio, SinalContrato } from "@/lib/api/contracts-sinais";

/** "02362976000130-1-000023/2025" (compra) -> página no PNCP. */
export function linkCompraPncp(numeroControle?: string | null) {
  const m = numeroControle?.match(/^(\d{14})-\d+-(\d+)\/(\d{4})$/);
  if (!m) return null;
  return `https://pncp.gov.br/app/editais/${m[1]}/${m[3]}/${Number(m[2])}`;
}

/** "04274064000131-2-000002/2025" (contrato) -> página do contrato no PNCP, com o valor contratado. */
export function linkContratoPncp(numeroControle?: string | null) {
  const m = numeroControle?.match(/^(\d{14})-2-(\d+)\/(\d{4})$/);
  if (!m) return null;
  return `https://pncp.gov.br/app/contratos/${m[1]}/${m[3]}/${Number(m[2])}`;
}

/**
 * Sinais de um contrato da lista de maiores. O arquivo de sinais sai na mesma ordem da lista,
 * então a posição decide (a mesma contratação pode ter vários contratos de mesmo valor); sem
 * posição, ou se a posição não bate, procura pela contratação, o valor e o fornecedor.
 */
export function sinaisDoContrato(
  sinais: SinaisMunicipio | null | undefined,
  contrato: { pncp?: string | null; valor: number; ni?: string | null },
  posicao?: number,
): SinalContrato | null {
  if (!sinais || !contrato.pncp) return null;
  const bate = (s: SinalContrato) =>
    s.pncp === contrato.pncp &&
    s.valor === contrato.valor &&
    (!s.ni || !contrato.ni || s.ni === contrato.ni);
  const naPosicao = posicao != null ? sinais.contratos[posicao] : undefined;
  if (naPosicao && bate(naPosicao)) return naPosicao;
  return sinais.contratos.find(bate) ?? null;
}

export type Etiqueta = { chave: string; rotulo: string; explicacao: string; normal: string };

/** Etiquetas factuais de um contrato. Nunca afirmam irregularidade: dizem o que foi declarado. */
export function etiquetasContrato(s: SinalContrato | null | undefined): Etiqueta[] {
  if (!s) return [];
  const out: Etiqueta[] = [];
  if (s.semLicitacao) {
    const tipo = s.modalidade === "Inexigibilidade" ? "inexigibilidade" : "dispensa";
    out.push({
      chave: "sem-licitacao",
      rotulo: s.motivo ? `Sem licitação · ${s.motivo}` : "Sem licitação",
      explicacao: `A prefeitura contratou por ${tipo} de licitação${
        s.lei ? `, citando ${s.lei}` : ""
      }.`,
      normal:
        tipo === "inexigibilidade"
          ? "A lei permite não licitar quando não há competição possível, como fornecedor exclusivo ou artista."
          : "A lei permite dispensar a licitação em casos como emergência, calamidade ou compras de valor baixo.",
    });
  }
  if (s.sigilo) {
    out.push({
      chave: "sigilo",
      rotulo: "Orçamento sigiloso",
      explicacao: `A prefeitura marcou a contratação como ${
        s.sigilo === "total" ? "totalmente" : "parcialmente"
      } sigilosa no PNCP. O valor do contrato é público; o que fica oculto é a estimativa de preço feita antes da contratação.`,
      normal:
        "A Lei 14.133 (art. 24) permite manter o orçamento estimado em sigilo até o fim da disputa, para não orientar os preços das propostas.",
    });
  }
  return out;
}

/** Resumo da cidade: quanto foi contratado sem licitação no ano (contagem mínima). */
export function fraseSemLicitacao(sinais: SinaisMunicipio | null | undefined) {
  const sem = sinais?.semLicitacao;
  const total = sinais?.total;
  if (!sem || !total || total.quantidade === 0 || sem.quantidade === 0) return null;
  const n = (v: number) => v.toLocaleString("pt-BR");
  const pct = total.valor > 0 ? Math.round((sem.valor / total.valor) * 100) : null;
  const partes = [
    sem.dispensa.quantidade > 0 && `${n(sem.dispensa.quantidade)} por dispensa`,
    sem.inexigibilidade.quantidade > 0 &&
      `${n(sem.inexigibilidade.quantidade)} por inexigibilidade`,
  ].filter(Boolean);
  return `Pelo menos ${n(sem.quantidade)} dos ${n(total.quantidade)} contratos de ${
    sinais!.ano
  } saíram sem licitação (${partes.join(" e ")})${
    pct != null ? `, somando ${pct}% do valor contratado` : ""
  }.`;
}

/** CNPJ só dígitos -> 00.000.000/0000-00; CPF já vem mascarado do ETL. */
export function formatarDocumento(ni?: string | null) {
  if (!ni) return "";
  if (/^\d{14}$/.test(ni)) {
    return ni.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  return ni;
}

/** Leitura da concentração: quanto do dinheiro foi para o maior fornecedor. */
export function fraseConcentracao(top1: number | null, top5: number | null, fornecedores: number) {
  if (top1 == null) return null;
  const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
  const base = `O maior fornecedor ficou com ${pct(top1)} do valor`;
  const cinco = top5 != null && fornecedores > 5 ? ` e os cinco maiores com ${pct(top5)}` : "";
  const alerta =
    top1 >= 50
      ? " Mais da metade do dinheiro foi para uma única empresa ou pessoa."
      : top5 != null && top5 >= 80 && fornecedores > 10
        ? " Poucos fornecedores concentram quase tudo."
        : top1 >= 30
          ? " Um só fornecedor ficou com 30% ou mais do dinheiro."
          : "";
  return `${base}${cinco}, entre ${fornecedores.toLocaleString("pt-BR")} fornecedores.${alerta}`;
}
