import type { ObservaSnapshot } from "@/lib/api/contracts";

export function makeSnapshotFixture(overrides: Partial<ObservaSnapshot> = {}): ObservaSnapshot {
  return {
    alertas: [
      {
        categoria: "Fiscal",
        data: "2026-06-02",
        descricao: "Despesa acima da receita no periodo analisado.",
        id: "alerta-1",
        municipio: "Manaus",
        severidade: "Atenção",
        titulo: "Pressao fiscal",
        uf: "AM",
      },
    ],
    composicaoDespesas: [{ categoria: "Saúde", valor: 34 }],
    composicaoReceitas: [{ categoria: "Transferências", valor: 52 }],
    contratos: [
      {
        fim: "2026-12-31",
        fornecedor: "Fornecedor Exemplo",
        id: "contrato-1",
        inicio: "2026-01-01",
        modalidade: "Pregão",
        municipio: "Manaus",
        objeto: "Aquisição de insumos",
        status: "Vigente",
        uf: "AM",
        valor: 120000,
      },
    ],
    fpmSerie: [{ fpm: 120, fpmAjustado: 118, mes: "2026-01" }],
    indicadoresSocio: [
      {
        delta: "+1,2%",
        descricao: "Indicador sintetico de exemplo.",
        nome: "IDHM",
        valor: "0,742",
      },
    ],
    municipios: [
      {
        despesa: 980,
        eficiencia: 72,
        id: "1302603",
        idh: 0.737,
        nome: "Manaus",
        populacao: 2063689,
        porte: "Metrópole",
        receita: 1120,
        receitaPerCapita: 5427,
        status: "Saudável",
        transparencia: 78,
        uf: "AM",
      },
    ],
    relatorios: [
      {
        atualizado: "2026-06-02",
        descricao: "Resumo executivo de exemplo.",
        id: "relatorio-1",
        paginas: 12,
        titulo: "Relatorio Executivo",
      },
    ],
    serieReceitaDespesa: [{ despesa: 98, mes: "2026-01", receita: 112 }],
    metadata: {
      dataAtualizacao: "2026-06-08T12:00:00Z",
      cobertura: "Completa",
    },
    ...overrides,
  };
}
