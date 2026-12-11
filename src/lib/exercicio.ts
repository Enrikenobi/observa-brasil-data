import { useSyncExternalStore } from "react";

// Exercício fiscal escolhido no topo da página. Nulo = o mais recente publicado.
// Fica na sessão do navegador: some ao fechar a aba, para ninguém voltar dias depois vendo um ano velho.
const CHAVE = "observa-exercicio";
let atual: number | null = null;
let lido = false;
const ouvintes = new Set<() => void>();

function ler(): number | null {
  if (!lido && typeof window !== "undefined") {
    lido = true;
    const salvo = Number(window.sessionStorage.getItem(CHAVE));
    atual = Number.isInteger(salvo) && salvo > 2000 ? salvo : null;
  }
  return atual;
}

export function setExercicio(ano: number | null) {
  atual = ano;
  lido = true;
  if (typeof window !== "undefined") {
    if (ano) window.sessionStorage.setItem(CHAVE, String(ano));
    else window.sessionStorage.removeItem(CHAVE);
  }
  ouvintes.forEach((ouvinte) => ouvinte());
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function useExercicioSelecionado() {
  return useSyncExternalStore(assinar, ler, () => null);
}
