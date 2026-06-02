import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/metodologia")({
  head: () => ({
    meta: [
      { title: "Metodologia — Observa Brasil" },
      { name: "description", content: "Fontes, critérios e cálculos utilizados pela plataforma Observa Brasil." },
    ],
  }),
  component: MetodologiaPage,
});

function MetodologiaPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Metodologia" description="Fontes de dados, periodicidade e critérios analíticos." />

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card className="p-6 md:p-8 prose-sm max-w-none">
          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold">Visão geral</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              O <strong className="text-foreground">Observa Brasil</strong> consolida dados públicos de 5.570 municípios brasileiros,
              originados de sistemas oficiais como SICONFI, SIOPS, SIOPE, Portal da Transparência, IBGE,
              DATASUS e INEP. As bases são processadas em pipeline próprio que padroniza nomenclaturas,
              valida integridade e produz indicadores derivados.
            </p>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-xl font-semibold">Fontes</h2>
            <ul className="space-y-2 text-sm">
              <li className="border-l-2 border-accent pl-3"><strong>SICONFI / STN</strong> — informações contábeis e fiscais.</li>
              <li className="border-l-2 border-accent pl-3"><strong>IBGE</strong> — estimativas populacionais, PIB e indicadores sociais.</li>
              <li className="border-l-2 border-accent pl-3"><strong>DATASUS</strong> — indicadores de saúde pública.</li>
              <li className="border-l-2 border-accent pl-3"><strong>INEP</strong> — IDEB e indicadores educacionais.</li>
              <li className="border-l-2 border-accent pl-3"><strong>Portal da Transparência</strong> — execução orçamentária e contratos.</li>
            </ul>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-xl font-semibold">Periodicidade</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Atualização mensal para dados fiscais (RREO/RGF) e anual para indicadores socioeconômicos.
              Contratos públicos são sincronizados semanalmente.
            </p>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-xl font-semibold">Cálculo dos índices</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              O <strong className="text-foreground">Índice de Eficiência Fiscal</strong> combina relação despesa/receita,
              cumprimento dos limites da LRF e capacidade de investimento. O <strong className="text-foreground">Índice de Transparência</strong>
              avalia 38 critérios objetivos do portal municipal (acessibilidade, atualização, granularidade dos dados).
            </p>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-xl font-semibold">Limitações</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Dados desta demonstração são fictícios e ilustrativos. Em ambiente produtivo, divergências entre
              fontes oficiais são reportadas como flags de qualidade.
            </p>
          </section>
        </Card>

        <aside className="flex flex-col gap-3">
          <Card className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Versão</div>
            <div className="font-display text-lg font-semibold">v1.0 · demonstração</div>
            <div className="mt-1 text-xs text-muted-foreground">Última revisão: 02/06/2026</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Licença de dados</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dados abertos sob CC-BY 4.0. Análises e índices derivados pelo Observa Brasil.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
