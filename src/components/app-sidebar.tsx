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
} from "lucide-react";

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
    label: "Visão Geral",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Municípios", url: "/municipios", icon: Building2 },
      { title: "Ranking Nacional", url: "/ranking", icon: Trophy },
      { title: "Mapa Interativo", url: "/mapa", icon: Map },
      { title: "Comparador", url: "/comparador", icon: GitCompare },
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
      <SidebarHeader className="border-b border-sidebar-border">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md px-2 py-2 focus-visible:outline-2"
          aria-label="Observa Brasil — página inicial"
        >
          <BrandMark className="h-7 w-7 shrink-0" />
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="font-display text-[1.0625rem] font-semibold text-sidebar-foreground">
              Observa Brasil
            </span>
            <span className="text-[11px] text-sidebar-foreground/60">
              Dados públicos municipais
            </span>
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
                      className="relative text-sidebar-foreground/80 data-[active=true]:font-semibold data-[active=true]:text-sidebar-foreground data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-sidebar-primary"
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
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

function BrandMark({ className }: { className?: string }) {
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
