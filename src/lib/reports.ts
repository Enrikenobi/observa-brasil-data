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
  type Municipio,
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

function municipalReport(municipio: Municipio): AnalyticReport {
  const analytics = getMunicipioAnalytics(municipio);
  const receitas = getMunicipioReceitas(municipio.id);
  const despesas = getMunicipioDespesas(municipio.id);
  const contratos = getMunicipioContratos(municipio.id);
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
    sources: ["SICONFI", "IBGE Cidades", "DATASUS", "INEP", "Portal da Transparência"],
  };
}

function executiveReport(): AnalyticReport {
  const alerts = getGlobalAnalyticAlerts(municipios);
  const regions = getRegionalAnalytics(municipios);
  const totalReceita = municipios.reduce((sum, municipio) => sum + municipio.receita, 0);
  const totalDespesa = municipios.reduce((sum, municipio) => sum + municipio.despesa, 0);
  const avgScore = Math.round(
    municipios.reduce((sum, municipio) => sum + getMunicipioAnalytics(municipio).score, 0) /
      municipios.length,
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
      { label: "Municípios", value: String(municipios.length) },
      { label: "Receita total", value: formatBRL(totalReceita) },
      { label: "Despesa total", value: formatBRL(totalDespesa) },
      { label: "Regiões", value: String(regions.length) },
    ],
    sources: ["SICONFI", "IBGE Cidades", "DATASUS", "INEP", "Portal da Transparência"],
  };
}

function comparativeReport(): AnalyticReport {
  const ranked = municipios
    .map((municipio) => ({ municipio, analytics: getMunicipioAnalytics(municipio) }))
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
      `${best.municipio.nome}/${best.municipio.uf} aparece no topo com score ${best.analytics.score}.`,
      `${worst.municipio.nome}/${worst.municipio.uf} exige atenção com score ${worst.analytics.score}.`,
      "A comparação usa pesos iniciais de educação, saúde, gestão fiscal, infraestrutura e transparência.",
    ],
    metrics: [
      { label: "Maior score", value: String(best.analytics.score) },
      { label: "Menor score", value: String(worst.analytics.score) },
      { label: "Municípios comparados", value: String(municipios.length) },
      { label: "Amplitude", value: String(best.analytics.score - worst.analytics.score) },
    ],
    sources: ["SICONFI", "IBGE Cidades", "DATASUS", "INEP"],
  };
}

function technicalReport(): AnalyticReport {
  const contratos = getContratosMunicipais();
  const totalContratos = contratos.reduce((sum, contrato) => sum + contrato.valor, 0);
  const highRisk = contratos.filter((contrato) => contrato.riscoConcentracao === "Alto").length;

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
      { label: "Fontes catalogadas", value: String(fontesDados.length) },
      { label: "Contratos analisados", value: String(contratos.length) },
      { label: "Total contratado", value: formatBRL(totalContratos) },
      { label: "Risco alto", value: String(highRisk) },
    ],
    sources: fontesDados.map((fonte) => fonte.nome),
  };
}

export function getAnalyticReports(): AnalyticReport[] {
  return [
    executiveReport(),
    comparativeReport(),
    technicalReport(),
    ...municipios.slice(0, 6).map(municipalReport),
  ];
}
