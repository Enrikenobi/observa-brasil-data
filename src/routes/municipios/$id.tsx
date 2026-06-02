import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Building2,
  CircleDollarSign,
  HeartPulse,
  Landmark,
  LineChart,
  ShieldAlert,
  Trophy,
} from "lucide-react";

import { ChartCard } from "@/components/chart-card";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getMunicipioAnalytics, getScoreLabel } from "@/lib/analytics";
import { formatBRL, formatNum, municipios } from "@/lib/observa-data";

export const Route = createFileRoute("/municipios/$id")({
  head: ({ params }) => {
    const municipio = municipios.find((m) => m.id === params.id);
    return {
      meta: [
        { title: municipio ? `${municipio.nome} — Observa Brasil` : "Município — Observa Brasil" },
        {
          name: "description",
          content: municipio
            ? `Perfil analítico de ${municipio.nome}/${municipio.uf}, com indicadores fiscais, sociais, score e alertas.`
            : "Perfil analítico municipal.",
        },
      ],
    };
  },
  component: MunicipioProfilePage,
});

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium tabular-nums">{value}</span>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="tabular-nums text-foreground">{Math.round(value)}</span>
      </div>
      <Progress value={value} />
    </div>
  );
}

function MunicipioProfilePage() {
  const { id } = Route.useParams();
  const municipio = municipios.find((m) => m.id === id);

  if (!municipio) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Município não encontrado"
          description="O identificador informado não existe na base carregada."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/municipios"><ArrowLeft className="h-3.5 w-3.5" />Voltar</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const analytics = getMunicipioAnalytics(municipio);
  const scoreLabel = getScoreLabel(analytics.score);
  const receitaPropriaPct = Math.round(analytics.autossuficiencia * 100);
  const dependenciaPct = Math.round(analytics.dependenciaFiscal * 100);

  const financialRows = [
    { label: "Receita total", value: formatBRL(municipio.receita) },
    { label: "Receita per capita", value: formatBRL(municipio.receitaPerCapita) },
    { label: "Despesa total", value: formatBRL(municipio.despesa) },
    { label: "Despesa per capita", value: formatBRL(analytics.despesaPerCapita) },
    { label: "Receita própria estimada", value: formatBRL(analytics.receitaPropria) },
    { label: "Transferências estimadas", value: formatBRL(analytics.transferencias) },
    { label: "FPM estimado", value: formatBRL(analytics.fpm) },
  ];

  const socialRows = [
    { label: "IDEB estimado", value: analytics.ideb.toFixed(1) },
    { label: "IDHM", value: analytics.idhm.toFixed(3) },
    { label: "Mortalidade infantil", value: `${analytics.mortalidadeInfantil.toFixed(1)} / mil` },
    { label: "Cobertura vacinal", value: `${analytics.coberturaVacinal.toFixed(1)}%` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={municipio.nome}
        description={`${municipio.uf} · ${analytics.regiao} · Perfil analítico municipal com score, finanças, indicadores sociais e alertas.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/municipios"><ArrowLeft className="h-3.5 w-3.5" />Municípios</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Score Municipal" value={`${analytics.score}`} hint={scoreLabel} icon={Trophy} />
        <KpiCard label="Dependência fiscal" value={`${dependenciaPct}%`} hint={analytics.dependenciaFiscalLabel} icon={Landmark} />
        <KpiCard label="Autossuficiência" value={`${receitaPropriaPct}%`} hint={analytics.autossuficienciaLabel} icon={CircleDollarSign} />
        <KpiCard label="Alertas analíticos" value={`${analytics.alerts.length}`} hint="regras ativas" icon={ShieldAlert} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="p-5">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Building2 className="h-4 w-4 text-primary" />
                Dados gerais
              </div>
              <MetricRow label="Município" value={`${municipio.nome}/${municipio.uf}`} />
              <MetricRow label="Região" value={analytics.regiao} />
              <MetricRow label="População" value={formatNum(municipio.populacao)} />
              <MetricRow label="Porte" value={municipio.porte} />
              <MetricRow label="PIB estimado" value={formatBRL(analytics.pib)} />
              <MetricRow label="PIB per capita" value={formatBRL(analytics.pibPerCapita)} />
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <LineChart className="h-4 w-4 text-primary" />
                Indicadores financeiros
              </div>
              {financialRows.map((row) => (
                <MetricRow key={row.label} label={row.label} value={row.value} />
              ))}
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <HeartPulse className="h-4 w-4 text-primary" />
                Indicadores sociais
              </div>
              {socialRows.map((row) => (
                <MetricRow key={row.label} label={row.label} value={row.value} />
              ))}
              <MetricRow label="Transparência" value={`${municipio.transparencia}/100`} />
              <MetricRow label="Eficiência" value={`${municipio.eficiencia}/100`} />
            </div>
          </div>
        </Card>

        <ChartCard title="Composição do score" description="Peso inicial: educação, saúde, gestão fiscal, infraestrutura e transparência">
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="font-display text-5xl font-semibold tabular-nums text-primary">
                  {analytics.score}
                </div>
                <div className="text-sm text-muted-foreground">{scoreLabel}</div>
              </div>
              <SeverityBadge level={analytics.score < 50 ? "Crítico" : analytics.score < 65 ? "Atenção" : "Saudável"} />
            </div>
            <ScoreBar label="Educação" value={analytics.scoreBreakdown.educacao} />
            <ScoreBar label="Saúde" value={analytics.scoreBreakdown.saude} />
            <ScoreBar label="Gestão fiscal" value={analytics.scoreBreakdown.gestaoFiscal} />
            <ScoreBar label="Infraestrutura" value={analytics.scoreBreakdown.infraestrutura} />
            <ScoreBar label="Transparência" value={analytics.scoreBreakdown.transparencia} />
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Alertas analíticos" description="Eventos gerados por regras iniciais do motor analítico">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Severidade</TableHead>
              <TableHead className="text-xs">Alerta</TableHead>
              <TableHead className="text-xs">Fonte</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analytics.alerts.map((alert) => (
              <TableRow key={alert.id}>
                <TableCell><SeverityBadge level={alert.level} /></TableCell>
                <TableCell>
                  <div className="font-medium">{alert.title}</div>
                  <div className="text-xs text-muted-foreground">{alert.description}</div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{alert.source}</TableCell>
              </TableRow>
            ))}
            {analytics.alerts.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhum alerta analítico gerado para este município.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ChartCard>
    </div>
  );
}
