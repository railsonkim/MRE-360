"use client";

import { useMemo, useState } from "react";
import { AlertOctagon, CheckCircle2, Clock3, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DEMANDAS, NIVEIS, type Demanda, type Status } from "@/lib/data";
import { useQuadro } from "@/lib/kanban";
import { infoDoKanban, PopupDemanda, type InfoDemanda } from "@/components/popup-demanda";
import { cn } from "@/lib/utils";
import { ExtrairBase } from "@/components/extrair-base";
import { base } from "@/lib/exportar";

const FILTROS: ("Todas" | Status)[] = ["Todas", "Em tratamento", "Vencida", "Resolvida"];

const STATUS: Record<Status, { variant: "warning" | "destructive" | "success"; Icone: typeof Clock3 }> = {
  "Em tratamento": { variant: "warning", Icone: Clock3 },
  Vencida: { variant: "destructive", Icone: AlertOctagon },
  Resolvida: { variant: "success", Icone: CheckCircle2 },
};

function tomPrazo(p: number, status: Status) {
  if (status === "Resolvida") return "success" as const;
  if (p >= 80) return "destructive" as const;
  if (p >= 50) return "warning" as const;
  return "primary" as const;
}

export function FilaDemandas() {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>("Todas");
  const [aberta, setAberta] = useState<InfoDemanda | null>(null);
  const quadro = useQuadro();

  // Se a demanda também está no Kanban, o popup mostra os detalhes de lá (histórico, área, próxima ação).
  const abrir = (d: Demanda) => {
    const k = quadro.find((x) => x.protocolo === d.protocolo);
    setAberta(
      k
        ? infoDoKanban(k)
        : { ...d, encerrada: d.status === "Resolvida" },
    );
  };

  const contagem = (f: (typeof FILTROS)[number]) => (f === "Todas" ? DEMANDAS.length : DEMANDAS.filter((d) => d.status === f).length);

  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return DEMANDAS.filter((d) => filtro === "Todas" || d.status === filtro).filter(
      (d) => !q || [d.protocolo, d.origem, d.municipio, d.assunto, d.responsavel].some((v) => v.toLowerCase().includes(q)),
    );
  }, [busca, filtro]);

  return (
    <Card>
      <CardHeader className="flex-wrap border-b pb-4">
        <div>
          <CardTitle>Fila de demandas</CardTitle>
          <CardDescription>Ordenada por consumo do prazo. Gatilhos de escalonamento em 30, 50, 65, 80 e 90%.</CardDescription>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
        <ExtrairBase
          size="sm"
          bases={() => [
            base(`Fila de demandas (${filtro})`, "fila-demandas", linhas, [
              { titulo: "Protocolo", valor: (d) => d.protocolo },
              { titulo: "Assunto", valor: (d) => d.assunto },
              { titulo: "Origem", valor: (d) => d.origem },
              { titulo: "Município", valor: (d) => d.municipio },
              { titulo: "Nível atual", valor: (d) => d.nivel },
              { titulo: "Prazo consumido (%)", valor: (d) => d.consumo },
              { titulo: "Vencimento", valor: (d) => d.prazo },
              { titulo: "Status", valor: (d) => d.status },
              { titulo: "Responsável", valor: (d) => d.responsavel },
            ]),
          ]}
        />
        <label className="flex h-8 w-full items-center sm:w-60 gap-2 rounded-md border border-input bg-card px-2.5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Filtrar fila…"
            className="w-full bg-transparent text-caption outline-none placeholder:text-subtle-foreground"
          />
        </label>
        </div>
      </CardHeader>

      <div role="tablist" className="flex gap-4 overflow-x-auto border-b px-5">
        {FILTROS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filtro === f}
            onClick={() => setFiltro(f)}
            className={cn(
              "-mb-px flex h-10 shrink-0 items-center whitespace-nowrap gap-1.5 border-b-2 text-body transition-colors",
              filtro === f ? "border-navy-900 font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {f}
            <span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground tabular">{contagem(f)}</span>
          </button>
        ))}
      </div>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Protocolo</TableHead>
            <TableHead>Assunto</TableHead>
            <TableHead>Município</TableHead>
            <TableHead>Nível atual</TableHead>
            <TableHead className="w-44">Prazo consumido</TableHead>
            <TableHead>Vencimento</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Responsável</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...linhas]
            .sort((a, b) => (a.status === "Resolvida" ? 1 : 0) - (b.status === "Resolvida" ? 1 : 0) || b.consumo - a.consumo)
            .map((d) => {
              const nivel = NIVEIS.find((n) => n.id === d.nivel)!;
              const st = STATUS[d.status];
              return (
                <TableRow
                  key={d.protocolo}
                  className="cursor-pointer"
                  tabIndex={0}
                  onClick={() => abrir(d)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), abrir(d))}
                >
                  <TableCell className="font-medium text-navy-800 tabular">{d.protocolo}</TableCell>
                  <TableCell>
                    <span className="block max-w-64 truncate text-foreground">{d.assunto}</span>
                    <span className="block text-caption text-muted-foreground">{d.origem}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{d.municipio}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      <span className="font-semibold">{d.nivel}</span> {nivel.titulo}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Progress value={d.consumo} tone={tomPrazo(d.consumo, d.status)} className="w-24" />
                      <span className="w-9 text-right text-caption font-medium tabular">{d.consumo}%</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular">{d.prazo}</TableCell>
                  <TableCell>
                    <Badge variant={st.variant}>
                      <st.Icone />
                      {d.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{d.responsavel}</TableCell>
                </TableRow>
              );
            })}
          {linhas.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                Nenhuma demanda encontrada para este filtro.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <PopupDemanda info={aberta} onFechar={() => setAberta(null)} />
    </Card>
  );
}
