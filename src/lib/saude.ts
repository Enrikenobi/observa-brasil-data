// Mortalidade infantil (DATASUS): taxas agregadas a partir do índice de municípios.
// Funções puras, testadas em saude.test.ts.

export type LinhaMortalidade = {
  uf: string;
  mortInfantil?: number | null;
  mortInfantilNascidos?: number | null;
};

/** Taxa de um grupo de municípios: soma óbitos e nascidos antes de dividir (por mil). */
export function taxaAgregada(linhas: LinhaMortalidade[]) {
  let obitos = 0;
  let nascidos = 0;
  for (const l of linhas) {
    if (l.mortInfantil == null || !l.mortInfantilNascidos) continue;
    obitos += (l.mortInfantil * l.mortInfantilNascidos) / 1000;
    nascidos += l.mortInfantilNascidos;
  }
  return nascidos ? Math.round((obitos / nascidos) * 10000) / 10 : null;
}

/** Abaixo disso um único óbito muda a taxa em mais de 2 pontos: o texto avisa. */
export const NASCIDOS_POUCOS = 500;

export function comparar(taxa: number, referencia: number | null) {
  if (referencia == null || referencia === 0) return null;
  const diff = (taxa - referencia) / referencia;
  if (Math.abs(diff) < 0.1) return "parecida com a média";
  return diff > 0 ? "acima da média" : "abaixo da média";
}
