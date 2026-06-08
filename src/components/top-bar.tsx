import { Search, Bell, Calendar } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur md:px-5">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mx-1 h-6" />

      <div className="relative hidden flex-1 max-w-md md:block">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar município, contrato, indicador..."
          className="h-9 pl-8 text-sm"
        />
      </div>

      <Button size="icon" variant="ghost" className="md:hidden ml-auto">
        <Search className="h-4 w-4" />
      </Button>

      <div className="ml-auto flex items-center gap-1.5 md:gap-2">
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs hidden sm:inline-flex">
          <Calendar className="h-3.5 w-3.5" />
          <span>2025 · Anual</span>
        </Button>
        <Button size="icon" variant="ghost" className="relative">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-destructive" />
        </Button>
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-primary text-primary-foreground text-xs font-medium">
            AN
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
