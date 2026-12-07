"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DEMANDAS, NIVEIS, type Status } from "@/lib/data";
import { cn } from "@/lib/utils";

const FILTROS: ("Todas" | Status)[] = ["Todas", "Em tratamento", "Vencida", "Resolvida"];

function corConsumo(p: number) {
  if (p >= 80) return "bg-red-100 text-red-700";
  if (p >= 50) return "bg-amber-100 text-amber-800";
  return "bg-eq-green-100 text-eq-green-600";
}

const corStatus: Record<Status, string> = {
  "Em tratamento": "bg-amber-50 text-amber-800 ring-amber-200",
  Vencida: "bg-red-50 text-red-700 ring-red-200",
  Resolvida: "bg-eq-green-100 text-green-800 ring-green-200",
};

export function FilaDemandas() {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>("Todas");

  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return DEMANDAS.filter((d) => (filtro === "Todas" ? true : d.status === filtro)).filter((d) =>
      q
        ? [d.protocolo, d.origem, d.municipio, d.assunto, d.responsavel].some((v) => v.toLowerCase().includes(q))
        : true,
    );
  }, [busca, filtro]);

  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-eq-navy-900">Fila de Demandas (Visão Gerencial)</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-muted p-0.5 text-xs">
            {FILTROS.map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  filtro === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring/40">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar demanda..."
              className="w-40 bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-xs">
          <thead>
            <tr className="border-b bg-muted/60 text-[11px] uppercase tracking-wide text-muted-foreground">
              {["Protocolo", "Origem", "Município", "Assunto", "Nível atual", "Prazo", "% Prazo", "Status", "Responsável"].map((h) => (
                <th key={h} className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((d) => {
              const nivel = NIVEIS.find((n) => n.id === d.nivel)!;
              return (
                <tr key={d.protocolo} className="border-b last:border-0 hover:bg-accent/50">
                  <td className="px-3 py-2 font-semibold text-eq-navy-800">{d.protocolo}</td>
                  <td className="px-3 py-2">{d.origem}</td>
                  <td className="px-3 py-2">{d.municipio}</td>
                  <td className="px-3 py-2">{d.assunto}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-semibold">
                    {d.nivel} – {nivel.titulo}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{d.prazo}</td>
                  <td className="px-3 py-2">
                    <span className={cn("rounded px-2 py-0.5 font-bold tabular-nums", corConsumo(d.consumo))}>{d.consumo}%</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 font-medium ring-1", corStatus[d.status])}>{d.status}</span>
                  </td>
                  <td className="px-3 py-2">{d.responsavel}</td>
                </tr>
              );
            })}
            {linhas.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                  Nenhuma demanda encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
