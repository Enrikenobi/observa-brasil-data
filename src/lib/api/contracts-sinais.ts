import { z } from "zod";

// Gerado por etl/observa_etl/sinais.py: {base}/sinais/municipios/{ibge}.json.
// Só o que a própria prefeitura declarou no PNCP (fase 1 dos sinais de alerta).

const qv = z.object({ quantidade: z.number(), valor: z.number() });

export const sinalContratoSchema = z.object({
  /** Número de controle da contratação (ou do contrato), como em contratosPncp.maiores. */
  pncp: z.string().nullable().optional(),
  valor: z.number().nullable().optional(),
  /** CNPJ (ou CPF mascarado) do fornecedor, como em contratosPncp.maiores. */
  ni: z.string().optional(),
  /** Número de controle do próprio contrato no PNCP (link direto). */
  contrato: z.string().optional(),
  modalidade: z.string().optional(),
  semLicitacao: z.boolean().optional(),
  /** Artigo de lei que a prefeitura citou para não licitar. */
  lei: z.string().optional(),
  motivo: z.string().optional(),
  sigilo: z.enum(["parcial", "total"]).optional(),
});

export const sinaisMunicipioSchema = z.object({
  ano: z.number().int(),
  total: qv.optional(),
  semLicitacao: qv
    .extend({
      dispensa: qv,
      inexigibilidade: qv,
      motivos: z.array(qv.extend({ motivo: z.string() })),
    })
    .optional(),
  contratos: z.array(sinalContratoSchema),
});

export type SinalContrato = z.infer<typeof sinalContratoSchema>;
export type SinaisMunicipio = z.infer<typeof sinaisMunicipioSchema>;
