import { normalizeSearch } from "@/lib/format";

// URL do perfil: /municipios/3550308-sao-paulo. Só o código IBGE importa; o nome é
// para quem lê o link e para o Google. /municipios/3550308 também funciona.
export function slugifyNome(nome: string) {
  return normalizeSearch(nome)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function municipioPathParam(municipio: { id: string; nome: string }) {
  return /^\d{7}$/.test(municipio.id)
    ? `${municipio.id}-${slugifyNome(municipio.nome)}`
    : municipio.id;
}

export function municipioIdFromParam(param: string) {
  const match = /^(\d{7})(?:-|$)/.exec(param);
  return match ? match[1] : param;
}

type Buscavel = { id: string; nome: string; uf: string; populacao: number };

// Busca por nome (sem acento), "nome/UF", "nome UF" ou código IBGE. Começo do nome
// vem antes de trecho no meio; empate fica com o mais populoso.
export function searchMunicipios<T extends Buscavel>(
  municipios: T[],
  query: string,
  limit = 30,
): T[] {
  const raw = query.trim();
  if (!raw) return [];
  if (/^\d{2,7}$/.test(raw)) {
    return municipios.filter((m) => m.id.startsWith(raw)).slice(0, limit);
  }
  const normalized = normalizeSearch(raw).replace(/[/,-]/g, " ").replace(/\s+/g, " ").trim();
  const ufMatch = /^(.*?)\s([a-z]{2})$/.exec(normalized);
  const scored: { m: T; score: number }[] = [];
  const tryMatch = (text: string, uf?: string) => {
    for (const m of municipios) {
      if (uf && m.uf.toLowerCase() !== uf) continue;
      const nome = normalizeSearch(m.nome);
      const index = nome.indexOf(text);
      if (index < 0) continue;
      scored.push({ m, score: index === 0 ? (nome === text ? 0 : 1) : 2 });
    }
  };
  if (ufMatch && ufMatch[1]) tryMatch(ufMatch[1], ufMatch[2]);
  if (!scored.length) tryMatch(normalized);
  return scored
    .sort((a, b) => a.score - b.score || b.m.populacao - a.m.populacao)
    .slice(0, limit)
    .map((item) => item.m);
}
