// Gráficos do painel. Regras: série única em azul-marinho; status só com ícone + rótulo;
// marcas finas, grade recessiva, valores em tinta de texto; tooltip nativo em cada marca.
import { CheckCircle2, Clock3, AlertOctagon } from "lucide-react";
import { KPIS, NIVEIS, ORIGENS, SEMANAS } from "@/lib/data";

const pct = (v: number, t: number) => `${((v / t) * 100).toFixed(1).replace(".", ",")}%`;

/** Distribuição da resolução por nível (meta proposta, a cada 100 demandas). */
export function ResolucaoPorNivel() {
  const max = Math.max(...NIVEIS.map((n) => n.meta));
  const acumulados = NIVEIS.map((_, i) => NIVEIS.slice(0, i + 1).reduce((a, n) => a + n.meta, 0));
  return (
    <table className="h-full w-full text-body">
      <caption className="sr-only">Resolução por nível hierárquico</caption>
      <thead className="sr-only">
        <tr><th>Nível</th><th>Resolvidas no nível</th><th>Acumulado</th></tr>
      </thead>
      <tbody>
        {NIVEIS.map((n, i) => {
          const acumulado = acumulados[i];
          return (
            <tr key={n.id} className="group" title={`${n.id} – ${n.titulo}: ${n.meta}% resolvidas neste nível · ${acumulado}% acumulado`}>
              <td className="w-44 py-1.5 pr-3 align-middle">
                <span className="font-medium text-foreground">{n.id}</span>{" "}
                <span className="text-muted-foreground">{n.titulo}</span>
              </td>
              <td className="py-1.5 align-middle">
                <div className="h-4 w-full rounded-sm bg-transparent">
                  <div
                    className="h-full rounded-r-[4px] bg-azul-700 transition-colors group-hover:bg-azul-900"
                    style={{ width: `${Math.max((n.meta / max) * 100, 1.5)}%` }}
                  />
                </div>
              </td>
              <td className="w-12 py-1.5 pl-3 text-right align-middle font-medium tabular">{n.meta}%</td>
              <td className="w-14 py-1.5 pl-2 text-right align-middle text-caption text-muted-foreground tabular">{acumulado}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Situação das demandas: barra 100% segmentada + legenda com ícones. */
export function SituacaoDemandas() {
  const total = KPIS.recebidas;
  const segs = [
    { rotulo: "Resolvidas", valor: KPIS.resolvidas, cor: "bg-success", Icone: CheckCircle2, ink: "text-success" },
    { rotulo: "Abertas no prazo", valor: KPIS.emTratamento, cor: "bg-warning-mark", Icone: Clock3, ink: "text-warning" },
    { rotulo: "Vencidas", valor: KPIS.vencidas, cor: "bg-destructive", Icone: AlertOctagon, ink: "text-destructive" },
  ];
  return (
    <div className="space-y-5">
      <div>
        <p className="text-metric font-semibold tabular">{pct(KPIS.resolvidas, total)}</p>
        <p className="text-caption text-muted-foreground">das {total} demandas recebidas foram resolvidas</p>
      </div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-[4px]" role="img" aria-label="Situação das demandas">
        {segs.map((s) => (
          <div key={s.rotulo} className={`${s.cor} h-full`} style={{ width: `${(s.valor / total) * 100}%`, minWidth: 4 }} title={`${s.rotulo}: ${s.valor} (${pct(s.valor, total)})`} />
        ))}
      </div>
      <ul className="divide-y">
        {segs.map(({ rotulo, valor, Icone, ink }) => (
          <li key={rotulo} className="flex items-center gap-2 py-2 text-body">
            <Icone className={`size-4 ${ink}`} />
            <span className="flex-1 text-foreground">{rotulo}</span>
            <span className="font-medium tabular">{valor}</span>
            <span className="w-14 text-right text-caption text-muted-foreground tabular">{pct(valor, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Demandas por origem: barras horizontais, série única. */
export function DemandasPorOrigem() {
  const max = Math.max(...ORIGENS.map((o) => o.total));
  const total = ORIGENS.reduce((a, o) => a + o.total, 0);
  return (
    <ul className="flex flex-1 flex-col justify-between gap-2">
      {ORIGENS.map((o) => (
        <li key={o.nome} className="group grid grid-cols-[9.5rem_1fr_2.5rem] items-center gap-3 text-body" title={`${o.nome}: ${o.total} (${pct(o.total, total)})`}>
          <span className="truncate text-muted-foreground group-hover:text-foreground">{o.nome}</span>
          <span className="h-4">
            <span className="block h-full rounded-r-[4px] bg-azul-700 group-hover:bg-azul-900" style={{ width: `${(o.total / max) * 100}%` }} />
          </span>
          <span className="text-right font-medium tabular">{o.total}</span>
        </li>
      ))}
    </ul>
  );
}

/** Recebidas × resolvidas por semana: barras agrupadas, 2 séries com legenda. */
export function RecebidasResolvidas() {
  const max = 160;
  const ticks = [0, 40, 80, 120, 160];
  return (
    <div>
      <div className="mb-3 flex gap-4 text-caption text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-2" /> Recebidas</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-1" /> Resolvidas</span>
      </div>
      <div className="relative h-44">
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-8 border-t border-dashed border-border" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="absolute -top-2 -left-8 w-6 text-right text-[11px] text-subtle-foreground tabular">{t}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-8 grid grid-cols-4 items-end gap-6 px-3">
          {SEMANAS.map((s) => (
            <div key={s.semana} className="flex h-full items-end justify-center gap-1">
              <div className="w-1/3 max-w-7 rounded-t-[4px] bg-chart-2" style={{ height: `${(s.recebidas / max) * 100}%` }} title={`${s.semana} · Recebidas: ${s.recebidas}`} />
              <div className="w-1/3 max-w-7 rounded-t-[4px] bg-chart-1" style={{ height: `${(s.resolvidas / max) * 100}%` }} title={`${s.semana} · Resolvidas: ${s.resolvidas}`} />
            </div>
          ))}
        </div>
      </div>
      <div className="ml-8 grid grid-cols-4 gap-6 px-3 pt-2 text-center text-caption text-muted-foreground">
        {SEMANAS.map((s) => <span key={s.semana}>{s.semana}</span>)}
      </div>
    </div>
  );
}
