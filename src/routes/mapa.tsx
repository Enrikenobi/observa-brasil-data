import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { BrazilMapPlaceholder } from "@/components/brazil-map-placeholder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/mapa")({
  head: () => ({
    meta: [
      { title: "Mapa Interativo — Observa Brasil" },
      { name: "description", content: "Visualização geográfica dos indicadores municipais por região." },
    ],
  }),
  component: MapaPage,
});

function MapaPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Mapa Interativo" description="Distribuição geográfica dos indicadores selecionados." />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="p-3">
          <BrazilMapPlaceholder />
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Indicador</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Select defaultValue="transparencia">
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="transparencia">Transparência</SelectItem>
                  <SelectItem value="eficiencia">Eficiência fiscal</SelectItem>
                  <SelectItem value="idh">IDH</SelectItem>
                  <SelectItem value="saude">Cobertura SUS</SelectItem>
                  <SelectItem value="educacao">IDEB</SelectItem>
                </SelectContent>
              </Select>
              <Select defaultValue="2025">
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="2025">2025</SelectItem>
                  <SelectItem value="2024">2024</SelectItem>
                  <SelectItem value="2023">2023</SelectItem>
                </SelectContent>
              </Select>
              <Button className="w-full h-9" size="sm">Aplicar</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Resumo por região</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {[
                { r: "Sudeste", v: 92 }, { r: "Nordeste", v: 78 }, { r: "Sul", v: 71 },
                { r: "Centro-Oeste", v: 62 }, { r: "Norte", v: 45 },
              ].map((x) => (
                <div key={x.r} className="flex items-center gap-2">
                  <span className="w-24 text-muted-foreground">{x.r}</span>
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${x.v}%` }} />
                  </div>
                  <span className="w-8 text-right tabular-nums font-medium">{x.v}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
