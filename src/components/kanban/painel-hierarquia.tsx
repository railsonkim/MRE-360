"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NIVEIS, type Nivel } from "@/lib/data";
import { aberta, escalonamentoPendente, type DemandaKanban } from "@/lib/kanban";
import { cn } from "@/lib/utils";

type Modo = "meta" | "realizado";

/**
 * Painel de hierarquia do Kanban.
 * 1) Resolução por nível (meta da pirâmide 70/15/8/4/2/1 ou realizado nas demandas do quadro), com acumulado.
 * 2) Carga atual por nível: demandas abertas e escalonamentos pendentes. Clicar filtra o quadro.
 */
export function PainelHierarquia({
  demandas,
  nivelAtivo,
  onNivel,
}: {
  demandas: DemandaKanban[];
  nivelAtivo: Nivel | null;
  onNivel: (n: Nivel | null) => void;
}) {
  const [modo, setModo] = useState<Modo>("meta");

  const resolvidas = demandas.filter((d) => d.resolvidaEm);
  const valores = NIVEIS.map((n) =>
    modo === "meta"
      ? n.meta
      : resolvidas.length
        ? Math.round((resolvidas.filter((d) => d.resolvidaEm === n.id).length / resolvidas.length) * 100)
        : 0,
  );
  const acumulados = valores.map((_, i) => Math.min(100, valores.slice(0, i + 1).reduce((a, v) => a + v, 0)));
  const max = Math.max(...valores, 1);

  const abertas = demandas.filter(aberta);
  const carga = NIVEIS.map((n) => ({
    ...n,
    abertas: abertas.filter((d) => d.nivel === n.id).length,
    pendentes: abertas.filter((d) => d.nivel === n.id && escalonamentoPendente(d)).length,
  }));
  const maxCarga = Math.max(...carga.map((c) => c.abertas), 1);

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle className="text-[15px]">Resolução por nível hierárquico</CardTitle>
          <CardDescription className="text-body">
            Percentual resolvido em cada nível e acumulado (a cada 100 demandas)
          </CardDescription>
        </div>
        <div role="tablist" aria-label="Base do percentual" className="inline-flex w-fit rounded-md bg-muted p-0.5 text-caption">
          {(["meta", "realizado"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={modo === m}
              onClick={() => setModo(m)}
              className={cn(
                "h-7 rounded-[5px] px-2.5 font-medium transition-colors",
                modo === m ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "meta" ? "Meta" : `Realizado no quadro (${resolvidas.length})`}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <table className="w-full text-body">
          <caption className="sr-only">Resolução por nível hierárquico</caption>
          <thead className="sr-only">
            <tr>
              <th>Nível</th>
              <th>Resolvidas no nível</th>
              <th>%</th>
              <th>Acumulado</th>
            </tr>
          </thead>
          <tbody>
            {NIVEIS.map((n, i) => (
              <tr key={n.id} className="group" title={`${n.id} – ${n.titulo}: ${valores[i]}% resolvidas neste nível · ${acumulados[i]}% acumulado`}>
                <td className="w-40 py-2 pr-3 align-middle whitespace-nowrap">
                  <span className="font-semibold text-foreground">{n.id}</span>{" "}
                  <span className="text-muted-foreground">{n.titulo}</span>
                </td>
                <td className="py-2 align-middle">
                  <div className="h-4 w-full">
                    <div
                      className="h-full rounded-r-[4px] bg-navy-700 transition-[width,background-color] group-hover:bg-navy-900"
                      style={{ width: `${Math.max((valores[i] / max) * 100, 1.5)}%` }}
                    />
                  </div>
                </td>
                <td className="w-12 py-2 pl-3 text-right align-middle font-semibold tabular">{valores[i]}%</td>
                <td className="w-12 py-2 pl-2 text-right align-middle text-caption text-muted-foreground tabular">{acumulados[i]}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-body font-semibold text-foreground">Carga atual por nível</p>
            {nivelAtivo && (
              <button onClick={() => onNivel(null)} className="text-caption font-medium text-navy-700 hover:underline">
                Ver todos
              </button>
            )}
          </div>
          <p className="mb-3 text-caption text-muted-foreground">Demandas abertas e gatilho máximo da régua. Clique para filtrar o quadro.</p>
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {carga.map((c) => {
              const ativo = nivelAtivo === c.id;
              return (
                <li key={c.id}>
                  <button
                    onClick={() => onNivel(ativo ? null : c.id)}
                    aria-pressed={ativo}
                    className={cn(
                      "grid w-full grid-cols-[2.25rem_1fr_auto] items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted",
                      ativo && "bg-navy-50 ring-1 ring-navy-300",
                    )}
                  >
                    <span className="text-body font-semibold">{c.id}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-caption text-muted-foreground">
                        <span className="truncate">{c.titulo}</span>
                        <span className="text-subtle-foreground">· {c.gatilho}%</span>
                      </span>
                      <span className="mt-1 block h-1.5 w-full rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-navy-600" style={{ width: `${(c.abertas / maxCarga) * 100}%` }} />
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {c.pendentes > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded-full border border-warning-border bg-warning-bg px-1.5 text-[11px] font-medium text-warning"
                          title={`${c.pendentes} com escalonamento pendente pela régua`}
                        >
                          <AlertTriangle className="size-3" />
                          {c.pendentes}
                        </span>
                      )}
                      <span className="w-5 text-right text-body font-semibold tabular">{c.abertas}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
