import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function SeverityBadge({ level }: { level: "Crítico" | "Atenção" | "Info" | "Saudável" }) {
  const styles: Record<string, string> = {
    "Crítico": "bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/10",
    "Atenção": "bg-warning/15 text-[color:oklch(0.45_0.15_75)] border-warning/30 hover:bg-warning/15",
    "Info": "bg-accent/15 text-[color:oklch(0.3_0.13_230)] border-accent/30 hover:bg-accent/15",
    "Saudável": "bg-success/10 text-[color:oklch(0.42_0.15_155)] border-success/30 hover:bg-success/10",
  };
  return (
    <Badge variant="outline" className={cn("rounded-md font-medium", styles[level])}>
      {level}
    </Badge>
  );
}
