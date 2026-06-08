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
        <div className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <span className="font-display text-sm font-bold">OB</span>
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="font-display text-sm font-semibold text-sidebar-foreground">
              Observa Brasil
            </span>
            <span className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">
              Dados públicos municipais
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50">
              {g.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                      <Link to={item.url}>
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
        <div className="px-2 py-2 text-[10px] text-sidebar-foreground/50 group-data-[collapsible=icon]:hidden">
          v1.0 · demonstração
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
