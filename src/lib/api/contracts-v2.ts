import { z } from "zod";

import {
  categoriaValorSchema,
  fonteDadosSchema,
  fpmSerieSchema,
  indicadorMunicipalSchema,
  indicadorSocioSchema,
  serieReceitaDespesaSchema,
  snapshotMetadataSchema,
} from "@/lib/api/contracts";

// Formato v2, gerado pelo ETL (etl/observa_etl/build.py) para os 5.570 municípios:
// - {base}/indice.json: resumo de todos os municípios em linhas compactas (arrays na
//   ordem de `colunas`) + agregados nacionais. Carregado uma vez por visita.
// - {base}/municipios/{ibge}.json: série histórica e indicadores de um município.

const celula = z.union([z.string(), z.number(), z.null()]);

export const serieHistoricaNacionalSchema = z.object({
  exercicio: z.number().int(),
  receita: z.number(),
  despesa: z.number(),
  fpm: z.number(),
  receitaPropria: z.number(),
});

export const indiceV2Schema = z.object({
  versao: z.literal(2),
  metadata: snapshotMetadataSchema.extend({
    municipiosIbge: z.number().int().optional(),
    municipiosComDados: z.number().int().optional(),
    municipiosPorExercicio: z.record(z.string(), z.number()).optional(),
  }),
  colunas: z.object({
    municipio: z.array(z.string()),
    receitas: z.array(z.string()),
    despesas: z.array(z.string()),
  }),
  municipios: z.array(z.array(celula)),
  // [codigoIbge, nome, uf, populacao] de quem não entregou a DCA no período.
  semDados: z.array(z.tuple([z.string(), z.string(), z.string(), z.number()])),
  serieReceitaDespesa: z.array(serieReceitaDespesaSchema),
  serieHistorica: z.array(serieHistoricaNacionalSchema),
  composicaoDespesas: z.array(categoriaValorSchema),
  composicaoReceitas: z.array(categoriaValorSchema),
  fpmSerie: z.array(fpmSerieSchema),
  indicadoresSocio: z.array(indicadorSocioSchema),
  fontesDados: z.array(fonteDadosSchema),
});

export type IndiceV2 = z.infer<typeof indiceV2Schema>;
export type SerieHistoricaNacional = z.infer<typeof serieHistoricaNacionalSchema>;

export const municipioDetalheSchema = z.object({
  versao: z.literal(2),
  codigoIbge: z.string().length(7),
  nome: z.string(),
  uf: z.string().length(2),
  atualizadoEm: z.string(),
  serieHistorica: z.array(serieHistoricaNacionalSchema),
  indicadores: z.array(indicadorMunicipalSchema),
});

export type MunicipioDetalhe = z.infer<typeof municipioDetalheSchema>;
