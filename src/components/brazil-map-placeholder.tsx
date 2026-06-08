// Placeholder estilizado do mapa do Brasil — sem libs externas.
// Mantém a tela útil até a futura integração com Leaflet/GeoJSON municipal.

const regioes = [
  { id: "N", nome: "Norte", x: 90, y: 60, w: 180, h: 110 },
  { id: "NE", nome: "Nordeste", x: 270, y: 70, w: 140, h: 150 },
  { id: "CO", nome: "Centro-Oeste", x: 140, y: 180, w: 140, h: 90 },
  { id: "SE", nome: "Sudeste", x: 260, y: 220, w: 130, h: 90 },
  { id: "S", nome: "Sul", x: 200, y: 310, w: 120, h: 80 },
];

function color(i: number) {
  const l = 0.86 - i * 0.48;
  return `oklch(${l} 0.13 230)`;
}

export function BrazilMapPlaceholder({
  values,
  valueSuffix = "",
}: {
  values?: Record<string, number>;
  valueSuffix?: string;
}) {
  const allValues = regioes.map((regiao) => values?.[regiao.nome] ?? 0);
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  const intensityFor = (value: number) => {
    if (max === min) return 0.55;
    return (value - min) / (max - min);
  };

  return (
    <div className="relative w-full overflow-hidden rounded-md border border-border bg-muted/30">
      <svg viewBox="0 0 500 420" className="h-full w-full">
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="oklch(0.92 0.01 240)"
              strokeWidth="0.5"
            />
          </pattern>
        </defs>
        <rect width="500" height="420" fill="url(#grid)" />

        {regioes.map((r) => (
          <g key={r.id}>
            {(() => {
              const value = values?.[r.nome] ?? 0;
              const intensity = intensityFor(value);
              return (
                <>
                  <rect
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    rx={8}
                    fill={color(intensity)}
                    stroke="oklch(0.28 0.08 255)"
                    strokeWidth="1.5"
                    opacity={0.9}
                  />
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 + 4}
                    textAnchor="middle"
                    className="fill-white font-display text-[13px] font-semibold"
                  >
                    {r.nome}
                  </text>
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 + 22}
                    textAnchor="middle"
                    className="fill-white/80 text-[10px]"
                  >
                    {value}
                    {valueSuffix}
                  </text>
                </>
              );
            })()}
          </g>
        ))}

        <text x={20} y={400} className="fill-muted-foreground text-[10px]">
          Visualização regional provisória · futura camada municipal via GeoJSON
        </text>
      </svg>

      <div className="absolute bottom-3 right-3 flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs shadow-sm">
        <span className="text-muted-foreground">Baixo</span>
        <div
          className="h-2 w-32 rounded-full"
          style={{
            background: "linear-gradient(to right, oklch(0.85 0.13 230), oklch(0.35 0.13 230))",
          }}
        />
        <span className="text-muted-foreground">Alto</span>
      </div>
    </div>
  );
}
