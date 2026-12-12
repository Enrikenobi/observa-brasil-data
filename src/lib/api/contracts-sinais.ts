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

// Gerado por etl/observa_etl/fornecedores.py: {base}/sinais/fornecedores/municipios/{ibge}.json.
// O que a Receita, a CGU (CEIS/CNEP) e o TSE mostram dos fornecedores da cidade (fases 2 e 3).

export const candidaturaSchema = z.object({
  ano: z.number().int(),
  cargo: z.string(),
  municipio: z.string().nullable().optional(),
  uf: z.string(),
  eleito: z.boolean(),
  /** Os 6 dígitos do CPF que a Receita mostra batem com o CPF publicado pelo TSE. */
  cpfConfere: z.boolean(),
  mesmaCidade: z.boolean(),
});

export const vinculoServidorSchema = z.object({
  municipio: z.string(),
  uf: z.string(),
  orgao: z.string(),
  cargo: z.string(),
  vinculo: z.string(),
  /** AAAAMM do primeiro e do último mês na folha. */
  de: z.string(),
  ate: z.string(),
  mesmaCidade: z.boolean(),
});

export const sancaoSchema = z.object({
  cadastro: z.string(),
  categoria: z.string(),
  inicio: z.string().nullable().optional(),
  fim: z.string().nullable().optional(),
  orgao: z.string(),
  uf: z.string().nullable().optional(),
  abrangencia: z.string().nullable().optional(),
  processo: z.string().nullable().optional(),
});

export const fichaFornecedorSchema = z.object({
  nome: z.string().nullable().optional(),
  abertura: z.string().nullable().optional(),
  situacao: z.string().nullable().optional(),
  dataSituacao: z.string().nullable().optional(),
  capital: z.number().nullable().optional(),
  porte: z.string().nullable().optional(),
  natureza: z.string().nullable().optional(),
  socios: z.array(
    z.object({
      nome: z.string(),
      tipo: z.string(),
      qualificacao: z.string(),
      entrada: z.string().nullable().optional(),
      candidaturas: z.array(candidaturaSchema).optional(),
      servidor: z.array(vinculoServidorSchema).optional(),
    }),
  ),
  maisSocios: z.number().int().optional(),
  sancoes: z.array(sancaoSchema),
});

export const sinalFornecedorSchema = z.enum(["sancao", "empresaNova", "capital", "socioCandidato"]);

export const fornecedoresMunicipioSchema = z.object({
  ano: z.number().int().nullable().optional(),
  fonte: z
    .object({
      receita: z.string().optional(),
      ceis: z.string().optional(),
      cnep: z.string().optional(),
      servidores: z.array(z.string()).optional(),
      geradoEm: z.string().optional(),
    })
    .passthrough(),
  fornecedores: z.record(z.string(), fichaFornecedorSchema),
  contratos: z.array(
    z.object({
      pncp: z.string().nullable().optional(),
      valor: z.number().nullable().optional(),
      ni: z.string().nullable().optional(),
      sinais: z.array(z.string()),
    }),
  ),
});

export type Candidatura = z.infer<typeof candidaturaSchema>;
export type Sancao = z.infer<typeof sancaoSchema>;
export type VinculoServidor = z.infer<typeof vinculoServidorSchema>;
export type FichaFornecedor = z.infer<typeof fichaFornecedorSchema>;
export type FornecedoresMunicipio = z.infer<typeof fornecedoresMunicipioSchema>;
