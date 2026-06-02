import { z } from "zod";

export const municipioSchema = z.object({
  id: z.string(),
  nome: z.string(),
  uf: z.string().length(2),
  populacao: z.number().int().nonnegative(),
  idh: z.number().min(0).max(1),
  receita: z.number().nonnegative(),
  despesa: z.number().nonnegative(),
  receitaPerCapita: z.number().nonnegative(),
  porte: z.enum(["Pequeno", "Médio", "Grande", "Metrópole"]),
  status: z.enum(["Saudável", "Atenção", "Crítico"]),
  transparencia: z.number().min(0).max(100),
  eficiencia: z.number().min(0).max(100),
});

export const alertaSchema = z.object({
  id: z.string(),
  municipio: z.string(),
  uf: z.string().length(2),
  titulo: z.string(),
  descricao: z.string(),
  severidade: z.enum(["Crítico", "Atenção", "Info"]),
  data: z.string(),
  categoria: z.string(),
});

export const contratoSchema = z.object({
  id: z.string(),
  fornecedor: z.string(),
  objeto: z.string(),
  municipio: z.string(),
  uf: z.string().length(2),
  valor: z.number().nonnegative(),
  inicio: z.string(),
  fim: z.string(),
  modalidade: z.string(),
  status: z.enum(["Vigente", "Encerrado", "Suspenso"]),
});

export const categoriaValorSchema = z.object({
  categoria: z.string(),
  valor: z.number(),
});

export const serieReceitaDespesaSchema = z.object({
  mes: z.string(),
  receita: z.number(),
  despesa: z.number(),
});

export const fpmSerieSchema = z.object({
  mes: z.string(),
  fpm: z.number(),
  fpmAjustado: z.number(),
});

export const indicadorSocioSchema = z.object({
  nome: z.string(),
  valor: z.string(),
  delta: z.string(),
  descricao: z.string(),
});

export const relatorioSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  descricao: z.string(),
  paginas: z.number().int().positive(),
  atualizado: z.string(),
});

export const observaSnapshotSchema = z.object({
  municipios: z.array(municipioSchema),
  alertas: z.array(alertaSchema),
  contratos: z.array(contratoSchema),
  serieReceitaDespesa: z.array(serieReceitaDespesaSchema),
  composicaoDespesas: z.array(categoriaValorSchema),
  composicaoReceitas: z.array(categoriaValorSchema),
  fpmSerie: z.array(fpmSerieSchema),
  indicadoresSocio: z.array(indicadorSocioSchema),
  relatorios: z.array(relatorioSchema),
});

export type ObservaSnapshot = z.infer<typeof observaSnapshotSchema>;
