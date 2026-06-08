import {
  getGlobalAnalyticAlerts,
  getMunicipioAnalytics,
  getRegionalAnalytics,
} from "@/lib/analytics";
import {
  fontesDados,
  formatBRL,
  getContratosMunicipais,
  getMunicipioContratos,
  getMunicipioDespesas,
  getMunicipioReceitas,
  municipios,
  type ContratoMunicipal,
  type DespesaMunicipal,
  type FonteDados,
  type Municipio,
  type ReceitaMunicipal,
} from "@/lib/observa-data";

export type ReportKind = "Municipal" | "Comparativo" | "Executivo" | "Técnico";

export type AnalyticReport = {
  id: string;
  kind: ReportKind;
  title: string;
  description: string;
  updatedAt: string;
  pages: number;
  subject: string;
  highlights: string[];
  metrics: Array<{ label: string; value: string }>;
  sources: string[];
};

export type ReportsDomainData = {
  contratosMunicipais: ContratoMunicipal[];
  despesasMunicipais: DespesaMunicipal[];
  fontesDados: FonteDados[];
  municipios: Municipio[];
  receitasMunicipais: ReceitaMunicipal[];
};

function getDefaultReportsDomainData(): ReportsDomainData {
  return {
    contratosMunicipais: getContratosMunicipais(),
    despesasMunicipais: municipios.flatMap((municipio) => getMunicipioDespesas(municipio.id)),
    fontesDados,
    municipios,
    receitasMunicipais: municipios.flatMap((municipio) => getMunicipioReceitas(municipio.id)),
  };
}

function getSources(data: ReportsDomainData) {
  const sourceNames = data.fontesDados.map((fonte) => fonte.nome);
  return sourceNames.length
    ? sourceNames
    : ["SICONFI", "IBGE Cidades", "DATASUS", "INEP", "Portal da Transparência"];
}

function municipalReport(municipio: Municipio, data: ReportsDomainData): AnalyticReport {
  const receitas = data.receitasMunicipais.filter(
    (receita) => receita.municipioId === municipio.id,
  );
  const despesas = data.despesasMunicipais.filter(
    (despesa) => despesa.municipioId === municipio.id,
  );
  const contratos = data.contratosMunicipais.filter(
    (contrato) => contrato.municipioId === municipio.id,
  );
  const analytics = getMunicipioAnalytics(municipio, { receitas });
  const fpm = receitas.find((receita) => receita.origem === "FPM")?.valor ?? 0;
  const pessoal = despesas.find((despesa) => despesa.funcao === "Pessoal")?.valor ?? 0;

  return {
    id: `municipal-${municipio.id}`,
    kind: "Municipal",
    title: `Relatório Municipal — ${municipio.nome}/${municipio.uf}`,
    description:
      "Leitura fiscal, social e contratual do município com score, dependência fiscal e alertas analíticos.",
    updatedAt: "2026-06-02",
    pages: 36 + analytics.alerts.length * 2,
    subject: `${municipio.nome}/${municipio.uf}`,
    highlights: [
      `Score municipal em ${analytics.score}, classificado como ${analytics.score >= 65 ? "favorável" : analytics.score >= 50 ? "regular" : "crítico"}.`,
      `Dependência fiscal de ${Math.round(analytics.dependenciaFiscal * 100)}%, com FPM estimado em ${formatBRL(fpm)}.`,
      `${analytics.alerts.length} alerta(s) analítico(s) ativo(s) para o município.`,
    ],
    metrics: [
      { label: "Receita total", value: formatBRL(municipio.receita) },
      { label: "Despesa total", value: formatBRL(municipio.despesa) },
      { label: "Despesa com pessoal", value: formatBRL(pessoal) },
      {
        label: "Contratos",
        value: formatBRL(contratos.reduce((sum, contrato) => sum + contrato.valor, 0)),
      },
    ],
    sources: getSources(data),
  };
}

function executiveReport(data: ReportsDomainData): AnalyticReport {
  const receitasByMunicipio = new Map<string, ReceitaMunicipal[]>();
  data.receitasMunicipais.forEach((receita) => {
    const current = receitasByMunicipio.get(receita.municipioId) ?? [];
    current.push(receita);
    receitasByMunicipio.set(receita.municipioId, current);
  });
  const alerts = getGlobalAnalyticAlerts(data.municipios, { receitasByMunicipio });
  const regions = getRegionalAnalytics(data.municipios, { receitasByMunicipio });
  const totalReceita = data.municipios.reduce((sum, municipio) => sum + municipio.receita, 0);
  const totalDespesa = data.municipios.reduce((sum, municipio) => sum + municipio.despesa, 0);
  const avgScore = Math.round(
    data.municipios.reduce(
      (sum, municipio) => sum + getMunicipioAnalytics(municipio, { receitasByMunicipio }).score,
      0,
    ) / Math.max(data.municipios.length, 1),
  );
  const topRegion = regions[0];

  return {
    id: "executivo-nacional",
    kind: "Executivo",
    title: "Relatório Executivo Nacional",
    description:
      "Síntese nacional de gestão fiscal, score municipal, alertas e distribuição regional.",
    updatedAt: "2026-06-02",
    pages: 42,
    subject: "Brasil",
    highlights: [
      `Score médio da amostra em ${avgScore}.`,
      `${alerts.length} alertas analíticos detectados, sendo ${alerts.filter((alert) => alert.level === "Crítico").length} críticos.`,
      `${topRegion?.regiao ?? "Sem região"} lidera o ranking regional por score médio.`,
    ],
    metrics: [
      { label: "Municípios", value: String(data.municipios.length) },
      { label: "Receita total", value: formatBRL(totalReceita) },
      { label: "Despesa total", value: formatBRL(totalDespesa) },
      { label: "Regiões", value: String(regions.length) },
    ],
    sources: getSources(data),
  };
}

function comparativeReport(data: ReportsDomainData): AnalyticReport {
  const ranked = data.municipios
    .map((municipio) => ({
      municipio,
      analytics: getMunicipioAnalytics(municipio, {
        receitas: data.receitasMunicipais.filter((receita) => receita.municipioId === municipio.id),
      }),
    }))
    .sort((a, b) => b.analytics.score - a.analytics.score);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];

  return {
    id: "comparativo-score",
    kind: "Comparativo",
    title: "Relatório Comparativo de Score Municipal",
    description:
      "Comparação entre municípios por score, dependência fiscal, autossuficiência e alertas.",
    updatedAt: "2026-06-02",
    pages: 58,
    subject: "Ranking comparativo",
    highlights: [
      `${best?.municipio.nome ?? "Sem município"}/${best?.municipio.uf ?? "--"} aparece no topo com score ${best?.analytics.score ?? 0}.`,
      `${worst?.municipio.nome ?? "Sem município"}/${worst?.municipio.uf ?? "--"} exige atenção com score ${worst?.analytics.score ?? 0}.`,
      "A comparação usa pesos iniciais de educação, saúde, gestão fiscal, infraestrutura e transparência.",
    ],
    metrics: [
      { label: "Maior score", value: String(best?.analytics.score ?? 0) },
      { label: "Menor score", value: String(worst?.analytics.score ?? 0) },
      { label: "Municípios comparados", value: String(data.municipios.length) },
      {
        label: "Amplitude",
        value: String((best?.analytics.score ?? 0) - (worst?.analytics.score ?? 0)),
      },
    ],
    sources: getSources(data),
  };
}

function technicalReport(data: ReportsDomainData): AnalyticReport {
  const totalContratos = data.contratosMunicipais.reduce(
    (sum, contrato) => sum + contrato.valor,
    0,
  );
  const highRisk = data.contratosMunicipais.filter(
    (contrato) => contrato.riscoConcentracao === "Alto",
  ).length;

  return {
    id: "tecnico-metodologico",
    kind: "Técnico",
    title: "Relatório Técnico do Motor Analítico",
    description:
      "Metodologia dos indicadores, regras de alerta, contratos, fontes e limitações da base demonstrativa.",
    updatedAt: "2026-06-02",
    pages: 74,
    subject: "Metodologia analítica",
    highlights: [
      "Score municipal pondera educação, saúde, gestão fiscal, infraestrutura e transparência.",
      "Alertas são derivados por regras determinísticas e devem ser auditáveis.",
      "Contratos recebem risco preliminar de concentração por valor relativo à despesa municipal.",
    ],
    metrics: [
      { label: "Fontes catalogadas", value: String(data.fontesDados.length) },
      { label: "Contratos analisados", value: String(data.contratosMunicipais.length) },
      { label: "Total contratado", value: formatBRL(totalContratos) },
      { label: "Risco alto", value: String(highRisk) },
    ],
    sources: getSources(data),
  };
}

export function getAnalyticReports(
  domainData: ReportsDomainData = getDefaultReportsDomainData(),
): AnalyticReport[] {
  return [
    executiveReport(domainData),
    comparativeReport(domainData),
    technicalReport(domainData),
    ...domainData.municipios.slice(0, 6).map((municipio) => municipalReport(municipio, domainData)),
  ];
}
