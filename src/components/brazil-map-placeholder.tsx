// Placeholder estilizado do mapa do Brasil — sem libs externas
// Representação abstrata por região, com heatmap

const regioes = [
  { id: "N", nome: "Norte", x: 90, y: 60, w: 180, h: 110, intensity: 0.45 },
  { id: "NE", nome: "Nordeste", x: 270, y: 70, w: 140, h: 150, intensity: 0.78 },
  { id: "CO", nome: "Centro-Oeste", x: 140, y: 180, w: 140, h: 90, intensity: 0.62 },
  { id: "SE", nome: "Sudeste", x: 260, y: 220, w: 130, h: 90, intensity: 0.92 },
  { id: "S", nome: "Sul", x: 200, y: 310, w: 120, h: 80, intensity: 0.71 },
];

function color(i: number) {
  // azul claro -> azul escuro
  const l = 0.85 - i * 0.5;
  return `oklch(${l} 0.13 230)`;
}

export function BrazilMapPlaceholder() {
  return (
    <div className="relative w-full overflow-hidden rounded-md border border-border bg-muted/30">
      <svg viewBox="0 0 500 420" className="h-full w-full">
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="oklch(0.92 0.01 240)" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="500" height="420" fill="url(#grid)" />

        {regioes.map((r) => (
          <g key={r.id}>
            <rect
              x={r.x} y={r.y} width={r.w} height={r.h}
              rx={8}
              fill={color(r.intensity)}
              stroke="oklch(0.28 0.08 255)"
              strokeWidth="1.5"
              opacity={0.9}
            />
            <text
              x={r.x + r.w / 2} y={r.y + r.h / 2 + 4}
              textAnchor="middle"
              className="fill-white font-display text-[13px] font-semibold"
            >
              {r.nome}
            </text>
            <text
              x={r.x + r.w / 2} y={r.y + r.h / 2 + 22}
              textAnchor="middle"
              className="fill-white/80 text-[10px]"
            >
              índice {(r.intensity * 100).toFixed(0)}
            </text>
          </g>
        ))}

        <text x={20} y={400} className="fill-muted-foreground text-[10px]">
          Visualização ilustrativa · dados fictícios para demonstração
        </text>
      </svg>

      <div className="absolute bottom-3 right-3 flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs shadow-sm">
        <span className="text-muted-foreground">Baixo</span>
        <div className="h-2 w-32 rounded-full" style={{ background: "linear-gradient(to right, oklch(0.85 0.13 230), oklch(0.35 0.13 230))" }} />
        <span className="text-muted-foreground">Alto</span>
      </div>
    </div>
  );
}
