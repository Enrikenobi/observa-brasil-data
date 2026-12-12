import { z } from "zod";

// Gerado por etl/observa_etl/emendas.py (Portal da Transparência, emendas por favorecido):
// - {base}/emendas/resumo.json: totais e ranking de autores por ano ("todos" = soma dos anos).
// - {base}/emendas/municipios/{ibge}.json: quem mandou dinheiro para a cidade, por ano.
// - {base}/emendas/autores/{codigo}.json: para quais cidades cada autor mandou, por ano.
// Só entram pagamentos à administração municipal (prefeitura e fundos municipais).

export const tipoAutorSchema = z.enum([
  "parlamentar",
  "bancada",
  "comissao",
  "relator",
  "sem_autor",
]);
export type TipoAutor = z.infer<typeof tipoAutorSchema>;

// [codigo, nome, valor, pix, cidades]
const linhaRankingSchema = z.tuple([z.string(), z.string(), z.number(), z.number(), z.number()]);

const totaisSchema = z.object({
  total: z.number().optional(),
  pix: z.number().optional(),
  parlamentar: z.number().optional(),
  bancada: z.number().optional(),
  comissao: z.number().optional(),
  relator: z.number().optional(),
  sem_autor: z.number().optional(),
  municipios: z.number().int(),
});

export const emendasResumoSchema = z.object({
  versao: z.literal(1),
  atualizado: z.string(),
  fonte: z.string(),
  fonteUrl: z.string(),
  criterio: z.string(),
  anos: z.array(z.number().int()),
  totais: z.record(z.string(), totaisSchema),
  ranking: z.record(
    z.string(),
    z.object({
      parlamentar: z.array(linhaRankingSchema).optional(),
      bancada: z.array(linhaRankingSchema).optional(),
      comissao: z.array(linhaRankingSchema).optional(),
    }),
  ),
});
export type EmendasResumo = z.infer<typeof emendasResumoSchema>;

export const emendasMunicipioSchema = z.object({
  versao: z.literal(1),
  codigoIbge: z.string(),
  anos: z.array(
    z.object({
      ano: z.number().int(),
      total: z.number(),
      pix: z.number(),
      // [codigo, nome, tipo, valor, pix]
      autores: z.array(z.tuple([z.string(), z.string(), tipoAutorSchema, z.number(), z.number()])),
    }),
  ),
});
export type EmendasMunicipio = z.infer<typeof emendasMunicipioSchema>;

export const emendasAutorSchema = z.object({
  versao: z.literal(1),
  codigo: z.string(),
  nome: z.string(),
  tipo: tipoAutorSchema,
  anos: z.array(
    z.object({
      ano: z.number().int(),
      total: z.number(),
      pix: z.number(),
      // [codigoIbge, valor, pix]
      municipios: z.array(z.tuple([z.string(), z.number(), z.number()])),
    }),
  ),
});
export type EmendasAutor = z.infer<typeof emendasAutorSchema>;

export const ROTULO_TIPO_AUTOR: Record<TipoAutor, string> = {
  parlamentar: "Deputado(a) ou senador(a)",
  bancada: "Bancada estadual",
  comissao: "Comissão",
  relator: "Relator-geral",
  sem_autor: "Autor não informado",
};
