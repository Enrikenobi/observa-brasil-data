import { z } from "zod";

/** Filtro da busca de contratos: pelo menos uma palavra, um CNPJ ou um município. */
export const buscaContratosFiltroSchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    ni: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .pipe(z.string().length(14))
      .optional(),
    ibge: z
      .string()
      .regex(/^\d{7}$/)
      .optional(),
    uf: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    ano: z.number().int().min(2021).max(2100).optional(),
    pagina: z.number().int().min(1).max(100).optional(),
  })
  .refine((f) => Boolean((f.q && f.q.length >= 3) || f.ni || f.ibge), {
    message: "Digite pelo menos 3 letras, um CNPJ ou escolha uma cidade",
  });

export type BuscaContratosFiltro = z.infer<typeof buscaContratosFiltroSchema>;

export interface ContratoEncontrado {
  id: string;
  ibge: string;
  municipio: string;
  uf: string;
  data: string | null;
  fornecedorNi: string;
  fornecedor: string;
  tipoPessoa: string | null;
  valor: number;
  categoria: string | null;
  objeto: string;
  compra: string | null;
  suspeito: boolean;
}

export interface BuscaContratosResultado {
  /** Falso quando o site não tem banco configurado (ex.: desenvolvimento local). */
  disponivel: boolean;
  total: number;
  valor: number;
  municipios: number;
  suspeitos: number;
  itens: ContratoEncontrado[];
}

/** O que a pessoa digitou vira filtro: 14 dígitos é CNPJ, o resto é palavra. */
export function filtroDoTexto(texto: string): Pick<BuscaContratosFiltro, "q" | "ni"> {
  const digitos = texto.replace(/\D/g, "");
  if (digitos.length === 14 && /^[\d./\-\s]+$/.test(texto.trim())) return { ni: digitos };
  return { q: texto.trim() };
}
