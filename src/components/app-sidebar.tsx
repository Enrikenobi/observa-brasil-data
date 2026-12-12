import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Building2,
  Trophy,
  Map,
  GitCompare,
  TrendingUp,
  TrendingDown,
  FileSignature,
  Coins,
  Activity,
  AlertTriangle,
  FileText,
  BookOpen,
  Scale,
  HandCoins,
  Landmark,
  Music,
  Users,
  Vote,
  Github,
} from "lucide-react";

import { REPO_URL } from "@/lib/site";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

const groups = [
  {
    label: "Panorama",
    items: [
      { title: "Visão Geral", url: "/painel", icon: LayoutDashboard },
      { title: "Municípios", url: "/municipios", icon: Building2 },
      { title: "Ranking Nacional", url: "/ranking", icon: Trophy },
      { title: "Mapa Interativo", url: "/mapa", icon: Map },
      { title: "Comparador", url: "/comparador", icon: GitCompare },
    ],
  },
  {
    label: "Contas Públicas",
    items: [
      { title: "Quem gasta mais", url: "/contas", icon: Scale },
      { title: "Quem financia", url: "/quem-financia", icon: HandCoins },
      { title: "Quem manda emendas", url: "/emendas", icon: Vote },
      { title: "Gasto com shows", url: "/shows", icon: Music },
      { title: "Estados", url: "/estados", icon: Landmark },
      { title: "Câmaras e eleitos", url: "/camaras", icon: Users },
    ],
  },
  {
    label: "Análise Fiscal",
    items: [
      { title: "Receitas", url: "/receitas", icon: TrendingUp },
      { title: "Despesas", url: "/despesas", icon: TrendingDown },
      { title: "Contratos", url: "/contratos", icon: FileSignature },
      { title: "FPM", url: "/fpm", icon: Coins },
    ],
  },
  {
    label: "Transparência",
    items: [
      { title: "Indicadores", url: "/indicadores", icon: Activity },
      { title: "Alertas", url: "/alertas", icon: AlertTriangle },
      { title: "Relatórios", url: "/relatorios", icon: FileText },
      { title: "Metodologia", url: "/metodologia", icon: BookOpen },
    ],
  },
];

export function AppSidebar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (url: string) => (url === "/" ? path === "/" : path.startsWith(url));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 shrink-0 justify-center border-b border-sidebar-border py-0">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md px-2 focus-visible:outline-2"
          aria-label="Observa Brasil — página inicial"
        >
          <BrandMark className="h-7 w-7 shrink-0" />
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-[1.0625rem] font-bold text-foreground">
              Observa <span className="text-primary">Brasil</span>
            </span>
            <span className="text-xs text-sidebar-foreground/80">Dados públicos municipais</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/55">
              {g.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={item.title}
                      className="h-9 rounded-lg text-[0.9375rem] font-medium text-sidebar-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold data-[active=true]:text-sidebar-accent-foreground"
                    >
                      <Link to={item.url} aria-current={isActive(item.url) ? "page" : undefined}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="px-2 py-2 text-[11px] leading-relaxed text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">
          <Link
            to="/metodologia"
            className="underline underline-offset-2 hover:text-sidebar-foreground"
          >
            Metodologia e fontes
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-1 flex items-center gap-1.5 underline underline-offset-2 hover:text-sidebar-foreground"
          >
            <Github aria-hidden className="h-3.5 w-3.5" />
            Código aberto no GitHub
          </a>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

export function BrandMark({ className }: { className?: string }) {
  // Três barras crescentes: leitura de dados sobre o território.
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <rect width="28" height="28" rx="6" fill="var(--sidebar-primary)" />
      <rect x="7" y="15" width="3.5" height="6" rx="1" fill="#fff" opacity="0.65" />
      <rect x="12.25" y="11" width="3.5" height="10" rx="1" fill="#fff" opacity="0.82" />
      <rect x="17.5" y="7" width="3.5" height="14" rx="1" fill="#fff" />
    </svg>
  );
}
