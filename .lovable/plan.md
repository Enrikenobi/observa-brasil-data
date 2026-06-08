# Observa Brasil — Estrutura Inicial

Plataforma de análise de dados públicos municipais com visual de BI profissional (Bloomberg/Tableau/Power BI), totalmente responsiva, com dados mockados.

## Design System

Tokens em `src/styles.css` (oklch):

- `--primary` azul escuro (#0B2447 approx) — navegação, headers, KPIs
- `--accent` azul claro (#19A7CE) — destaques, links, gráficos
- `--background` branco / `--muted` cinza neutro frio
- `--foreground` cinza escuro para texto
- Tipografia: Inter (corpo) + IBM Plex Sans (numéricos/dashboards) via Google Fonts
- Densidade compacta, bordas sutis, sombras leves, cantos `rounded-md` — estética data-dense, não consumer

## Layout

`__root.tsx` envolve tudo em `SidebarProvider` com:

- **AppSidebar** (`collapsible="icon"`) — logo "Observa Brasil", 13 itens com ícones lucide, item ativo destacado, agrupamento em duas seções (Visão Geral / Análise Fiscal / Transparência)
- **TopBar** — `SidebarTrigger`, breadcrumb, busca global (input), seletor de período, avatar
- **Main** com `<Outlet />` e padding responsivo

## Rotas (`src/routes/`)

```
index.tsx              -> /              Dashboard
municipios.tsx         -> /municipios
ranking.tsx            -> /ranking
mapa.tsx               -> /mapa
comparador.tsx         -> /comparador
receitas.tsx           -> /receitas
despesas.tsx           -> /despesas
contratos.tsx          -> /contratos
fpm.tsx                -> /fpm
indicadores.tsx        -> /indicadores
alertas.tsx            -> /alertas
relatorios.tsx         -> /relatorios
metodologia.tsx        -> /metodologia
```

Cada rota com `head()` próprio (title + description em PT-BR).

## Conteúdo das páginas

- **Dashboard**: 4 KPI cards (Municípios monitorados, Receita total, Despesa total, Alertas ativos) com delta %, gráfico de área (receita vs despesa 12 meses), gráfico de barras (top 10 municípios por receita per capita), donut (composição de despesas), tabela "Últimos alertas".
- **Municípios**: tabela com filtros (UF, porte, faixa populacional), busca, paginação, colunas: Município, UF, População, IDH, Receita, Despesa, Status.
- **Ranking Nacional**: tabela ranqueada com medalhas top 3, filtro por indicador (transparência, eficiência fiscal, educação, saúde).
- **Mapa Interativo**: placeholder com SVG/contorno do Brasil estilizado + legenda de heatmap + painel lateral de filtros (sem libs de mapa nesta fase).
- **Comparador**: 2–3 seletores de município lado a lado, tabela comparativa de indicadores e mini-gráficos.
- **Receitas / Despesas**: breakdown por categoria, gráficos empilhados, tabela detalhada.
- **Contratos**: tabela de contratos públicos (fornecedor, objeto, valor, vigência, status) com badges.
- **FPM**: série histórica do Fundo de Participação, gráfico de linha + tabela por mês.
- **Indicadores**: grid de cards de indicadores socioeconômicos (IDH, Gini, PIB per capita, mortalidade infantil, etc.).
- **Alertas**: lista/feed de alertas com severidade (crítico, atenção, info), filtros.
- **Relatórios**: grid de cards de relatórios disponíveis com botão "Baixar PDF" (placeholder).
- **Metodologia**: página de conteúdo (tipografia editorial) explicando fontes e cálculos.

## Componentes reutilizáveis (`src/components/`)

- `app-sidebar.tsx`
- `top-bar.tsx`
- `page-header.tsx` (título + descrição + ações)
- `kpi-card.tsx` (label, valor, delta, ícone)
- `data-table.tsx` (wrapper sobre shadcn Table com sort/filter visual)
- `chart-card.tsx` (wrapper de card + título + chart)
- `brazil-map-placeholder.tsx`
- `severity-badge.tsx`

## Gráficos

Usar Recharts (já compatível com shadcn `chart.tsx`). Tipos: AreaChart, BarChart, LineChart, PieChart/Donut.

## Dados mock

`src/data/mock.ts` exporta:

- `municipios` (≈ 50 registros plausíveis: SP, RJ, MG, BA, RS, etc.)
- `serieReceitaDespesa` (12 meses)
- `rankingIndicadores`
- `contratos`
- `alertas`
- `indicadoresSocioeconomicos`
- `fpmSerie`

## Responsividade

- Sidebar colapsa para ícones em ≥md, vira off-canvas em mobile via `Sheet` (já no shadcn sidebar)
- Grids: `grid-cols-1 md:grid-cols-2 xl:grid-cols-4` para KPIs
- Tabelas com `overflow-x-auto` em telas pequenas
- TopBar com busca oculta em mobile (vira ícone)

## Detalhes técnicos

- Stack atual: TanStack Start + shadcn/ui + Tailwind v4 + Recharts (a instalar) + lucide-react
- Sem backend / sem Lovable Cloud nesta fase
- Sem chamadas reais de API; tudo importado de `src/data/mock.ts`
- Atualizar `src/styles.css` com nova paleta e fontes
- `__root.tsx` recebe o shell com Sidebar (mantendo `<Outlet/>`, `HeadContent`, `Scripts`, error/notFound boundaries existentes)

## Entregáveis

13 rotas funcionais e navegáveis, sidebar responsiva, dashboard rico, dados mock coerentes — pronto para evoluir com APIs reais depois.
