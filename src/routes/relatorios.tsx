import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { relatorios } from "@/data/mock";
import { FileText, Download } from "lucide-react";

export const Route = createFileRoute("/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Observa Brasil" },
      { name: "description", content: "Biblioteca de relatórios analíticos sobre gestão pública municipal." },
    ],
  }),
  component: RelatoriosPage,
});

function RelatoriosPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Relatórios" description="Publicações analíticas para download e consulta." />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {relatorios.map((r) => (
          <Card key={r.id} className="p-5 flex flex-col gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold leading-snug">{r.titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{r.descricao}</p>
            </div>
            <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
              <span>{r.paginas} páginas · {new Date(r.atualizado).toLocaleDateString("pt-BR")}</span>
            </div>
            <Button size="sm" className="h-9 gap-1.5"><Download className="h-3.5 w-3.5" />Baixar PDF</Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
