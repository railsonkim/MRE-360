import { NIVEIS, ORIGENS, KPIS } from "@/lib/data";

export function FunilNiveis() {
  const niveis = [...NIVEIS].reverse(); // N6 no topo
  return (
    <div className="flex flex-col gap-1.5">
      {niveis.map((n, i) => {
        const largura = 28 + i * 14.4; // % — forma de pirâmide
        return (
          <div key={n.id} className="flex items-center gap-3">
            <div className="flex w-[58%] justify-center">
              <div
                className="flex h-7 items-center justify-center rounded-sm text-sm font-bold text-white shadow-sm"
                style={{
                  width: `${largura}%`,
                  backgroundColor: n.cor,
                  clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)",
                }}
              >
                {n.meta}%
              </div>
            </div>
            <div className="h-px flex-1 bg-border" />
            <span className="w-[38%] text-xs font-medium text-foreground">
              {n.id} – {n.titulo}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function DonutStatus() {
  const total = KPIS.recebidas;
  const fatias = [
    { rotulo: "Resolvidas", valor: KPIS.resolvidas, cor: "var(--success)" },
    { rotulo: "Em tratamento", valor: KPIS.emTratamento, cor: "var(--warning)" },
    { rotulo: "Vencidas", valor: KPIS.vencidas, cor: "var(--destructive)" },
  ];
  const r = 42;
  const c = 2 * Math.PI * r;
  let acumulado = 0;

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="size-36 shrink-0 -rotate-90" role="img" aria-label="Status das demandas">
        {fatias.map((f) => {
          const tam = (f.valor / total) * c;
          const el = (
            <circle
              key={f.rotulo}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={f.cor}
              strokeWidth="14"
              strokeDasharray={`${tam} ${c - tam}`}
              strokeDashoffset={-acumulado}
            />
          );
          acumulado += tam;
          return el;
        })}
        <text x="50" y="50" transform="rotate(90 50 50)" textAnchor="middle" className="fill-foreground text-[18px] font-bold">
          {total}
        </text>
        <text x="50" y="63" transform="rotate(90 50 50)" textAnchor="middle" className="fill-muted-foreground text-[8px]">
          Demandas
        </text>
      </svg>
      <ul className="space-y-3 text-sm">
        {fatias.map((f) => (
          <li key={f.rotulo} className="flex gap-2">
            <span className="mt-1 size-3 shrink-0 rounded-sm" style={{ backgroundColor: f.cor }} />
            <span>
              <span className="font-semibold">{f.rotulo}</span>
              <br />
              <span className="text-muted-foreground">
                {f.valor} ({((f.valor / total) * 100).toFixed(1).replace(".", ",")}%)
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarrasOrigem() {
  const max = Math.max(...ORIGENS.map((o) => o.total));
  return (
    <ul className="space-y-2">
      {ORIGENS.map((o) => (
        <li key={o.nome} className="grid grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-2 text-xs">
          <span className="truncate text-right font-medium">{o.nome}</span>
          <span className="flex items-center gap-2">
            <span
              className="h-3.5 rounded-sm bg-gradient-to-r from-eq-navy-800 to-eq-blue-600"
              style={{ width: `${(o.total / max) * 85}%` }}
            />
            <span className="font-semibold tabular-nums">{o.total}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
