// Contratos da prefeitura no PNCP: frases e links. Funções puras, testadas em contratos-pncp.test.ts.

/** "02362976000130-1-000023/2025" (compra) -> página no PNCP. */
export function linkCompraPncp(numeroControle?: string | null) {
  const m = numeroControle?.match(/^(\d{14})-\d+-(\d+)\/(\d{4})$/);
  if (!m) return null;
  return `https://pncp.gov.br/app/editais/${m[1]}/${m[3]}/${Number(m[2])}`;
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
        : "";
  return `${base}${cinco}, entre ${fornecedores.toLocaleString("pt-BR")} fornecedores.${alerta}`;
}
