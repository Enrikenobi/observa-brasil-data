import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Calculator, Database, FileCheck, Scale, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useFontesDadosData } from "@/hooks/use-observa-data";

export const Route = createFileRoute("/metodologia")({
  head: () => ({
    meta: [
      { title: "Metodologia — Observa Brasil" },
      {
        name: "description",
        content:
          "Fontes, critérios, fórmulas e regras analíticas utilizadas pela plataforma Observa Brasil.",
      },
    ],
  }),
  component: MetodologiaPage,
});

const scoreWeights = [
  { label: "Educação", value: 30 },
  { label: "Saúde", value: 25 },
  { label: "Gestão Fiscal", value: 20 },
  { label: "Infraestrutura", value: 15 },
  { label: "Transparência", value: 10 },
];

const fiscalClasses = [
  { range: "0-20%", label: "Muito Baixa" },
  { range: "20-40%", label: "Baixa" },
  { range: "40-60%", label: "Média" },
  { range: "60-80%", label: "Alta" },
  { range: "80-100%", label: "Muito Alta" },
];

const alertRules = [
  {
    title: "Despesa acima da receita",
    description: "Gera alerta crítico quando a despesa estimada supera a receita total.",
    source: "Regra fiscal: despesa / receita",
  },
  {
    title: "Dependência fiscal alta",
    description: "Gera atenção a partir de 60% e alerta crítico a partir de 80% de dependência.",
    source: "Indicador de dependência fiscal",
  },
  {
    title: "Transparência abaixo do recomendado",
    description: "Gera atenção quando o índice de transparência fica abaixo de 55 pontos.",
    source: "Índice de transparência",
  },
  {
    title: "Receita per capita alta com baixa eficiência",
    description: "Indica municípios com boa capacidade arrecadatória e baixa eficiência relativa.",
    source: "Receita per capita x eficiência",
  },
  {
    title: "Score municipal crítico",
    description: "Gera alerta crítico quando o score municipal fica abaixo de 45 pontos.",
    source: "Score Municipal Observa Brasil",
  },
];

function FormulaCard({
  title,
  formula,
  description,
}: {
  title: string;
  formula: string;
  description: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <Calculator className="h-4 w-4 text-primary" />
        <h3 className="font-display text-sm font-semibold">{title}</h3>
      </div>
      <div className="mt-3 rounded-md bg-muted/50 p-3 font-mono text-xs text-foreground">
        {formula}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{description}</p>
    </Card>
  );
}

function MetodologiaPage() {
  const fontesDados = useFontesDadosData();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Metodologia"
        description="Fórmulas, pesos, fontes, regras de alerta e limitações usadas pelo motor analítico."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <Card className="p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-semibold">Visão Geral</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              O Observa Brasil organiza dados públicos municipais em uma camada canônica, calcula
              indicadores derivados e gera alertas auditáveis. Nesta fase, os dados ainda são
              demonstrativos, mas o desenho técnico já separa fonte, cálculo, classificação e
              explicação para preparar a sincronização com APIs reais.
            </p>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <FormulaCard
              title="Dependência Fiscal"
              formula="(FPM + Fundeb + SUS + Convênios + Emendas) / Receita Total"
              description="Mede quanto o município depende de transferências para sustentar sua operação."
            />
            <FormulaCard
              title="Autossuficiência"
              formula="Receita Própria / Receita Total"
              description="Mede a capacidade relativa de arrecadação própria do município."
            />
            <FormulaCard
              title="Pressão Fiscal"
              formula="Despesa Total / Receita Total"
              description="Indica se a despesa está próxima, igual ou acima da receita disponível."
            />
            <FormulaCard
              title="Risco de Concentração"
              formula="Valor do Contrato / Despesa Municipal"
              description="Classifica contratos em risco baixo, médio ou alto conforme peso relativo no orçamento."
            />
          </div>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-semibold">Score Municipal</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              O score combina dimensões fiscais, sociais e de transparência em uma escala de 0 a
              100. Os pesos são iniciais e deverão ser versionados quando a API real entrar em
              produção.
            </p>
            <div className="mt-5 grid gap-3 md:grid-cols-5">
              {scoreWeights.map((item) => (
                <div key={item.label} className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                  <div className="mt-1 font-numeric text-xl font-semibold tabular-nums">
                    {item.value}%
                  </div>
                  <Progress value={item.value} className="mt-3" />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-semibold">Regras de Alerta</h2>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {alertRules.map((rule) => (
                <div key={rule.title} className="rounded-md border border-border p-4">
                  <div className="font-display text-sm font-semibold">{rule.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {rule.description}
                  </p>
                  <Badge variant="secondary" className="mt-3 text-[10px]">
                    {rule.source}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <FileCheck className="h-4 w-4 text-primary" />
              <div className="font-display text-sm font-semibold">Classificação Fiscal</div>
            </div>
            <div className="mt-3 space-y-2">
              {fiscalClasses.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-md bg-muted/40 px-3 py-2 text-sm"
                >
                  <span className="text-muted-foreground">{item.range}</span>
                  <span className="font-medium">{item.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              <div className="font-display text-sm font-semibold">Fontes Esperadas</div>
            </div>
            <div className="mt-3 space-y-3">
              {fontesDados.map((fonte) => (
                <div key={fonte.id} className="border-l-2 border-primary pl-3">
                  <div className="text-sm font-medium">{fonte.nome}</div>
                  <div className="text-xs text-muted-foreground">{fonte.orgao}</div>
                  <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {fonte.periodicidade}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Versão</div>
            <div className="mt-1 font-display text-lg font-semibold">v1.0 · demonstração</div>
            <div className="mt-1 text-xs text-muted-foreground">Última revisão: 02/06/2026</div>
          </Card>

          <Card className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Limitações</div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Os valores atuais são fictícios e determinísticos. Em produção, cada indicador deverá
              registrar fonte, competência, data de carga, qualidade e divergências entre bases
              oficiais.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
