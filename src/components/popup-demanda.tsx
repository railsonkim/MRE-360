"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { NIVEIS, type Nivel } from "@/lib/data";
import { aberta, br, consumo, ETAPAS, type DemandaKanban, type Evento } from "@/lib/kanban";

/** Informações importantes de uma demanda, vindas da fila do painel ou do quadro Kanban. */
export type InfoDemanda = {
  protocolo: string;
  assunto: string;
  status: string;
  origem: string;
  municipio: string;
  nivel: Nivel;
  responsavel: string;
  prazo: string; // já formatado (dd/mm/aaaa)
  consumo: number;
  encerrada?: boolean;
  criticidade?: string;
  recebimento?: string;
  areaExecutora?: string;
  proximaAcao?: string;
  historico?: Evento[];
  /** existe no quadro Kanban: mostra o atalho para abrir lá */
  noKanban?: boolean;
};

export function infoDoKanban(d: DemandaKanban): InfoDemanda {
  return {
    protocolo: d.protocolo,
    assunto: d.assunto,
    status: ETAPAS.find((e) => e.id === d.etapa)?.titulo ?? d.etapa,
    origem: d.origem,
    municipio: d.municipio,
    nivel: d.nivel,
    responsavel: d.responsavelAtual,
    prazo: br(d.prazo),
    consumo: consumo(d),
    encerrada: !aberta(d),
    criticidade: d.emergencial ? `${d.criticidade} · emergencial` : d.criticidade,
    recebimento: br(d.recebimento),
    areaExecutora: d.areaExecutora,
    proximaAcao: d.proximaAcao,
    historico: d.historico,
    noKanban: true,
  };
}

const tom = (p: number, encerrada?: boolean) =>
  encerrada ? ("success" as const) : p >= 80 ? ("destructive" as const) : p >= 50 ? ("warning" as const) : ("primary" as const);

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 text-body font-medium text-foreground">{children}</dd>
    </div>
  );
}

/** Popup (modal) com o resumo da demanda. Fecha com Esc, no X ou clicando fora. */
export function PopupDemanda({ info, onFechar }: { info: InfoDemanda | null; onFechar: () => void }) {
  useEffect(() => {
    if (!info) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [info, onFechar]);

  if (!info) return null;
  const nivel = NIVEIS.find((n) => n.id === info.nivel);
  const eventos = (info.historico ?? []).slice(-3).reverse();

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-demanda-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border bg-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption font-semibold text-navy-800 tabular">{info.protocolo}</span>
              <Badge variant={info.encerrada ? "success" : info.consumo >= 100 ? "destructive" : "warning"}>{info.status}</Badge>
            </div>
            <h2 id="popup-demanda-titulo" className="mt-1 text-title font-semibold text-foreground">
              {info.assunto}
            </h2>
          </div>
          <button onClick={onFechar} className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-caption">
              <span className="text-muted-foreground">Prazo consumido</span>
              <span className="font-semibold tabular">
                {info.consumo}% · vence {info.prazo}
              </span>
            </div>
            <Progress value={info.consumo} tone={tom(info.consumo, info.encerrada)} />
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Campo rotulo="Nível atual">
              {info.nivel}
              {nivel && <span className="font-normal text-muted-foreground"> · {nivel.titulo}</span>}
            </Campo>
            <Campo rotulo="Responsável">{info.responsavel}</Campo>
            <Campo rotulo="Origem">{info.origem}</Campo>
            <Campo rotulo="Município">{info.municipio}</Campo>
            {info.criticidade && <Campo rotulo="Criticidade">{info.criticidade}</Campo>}
            {info.recebimento && <Campo rotulo="Recebida em">{info.recebimento}</Campo>}
            {info.areaExecutora && <Campo rotulo="Área executora">{info.areaExecutora}</Campo>}
          </dl>

          {info.proximaAcao && (
            <div className="rounded-md border bg-muted/40 px-3 py-2">
              <div className="text-caption text-muted-foreground">Próxima ação</div>
              <div className="text-body">{info.proximaAcao}</div>
            </div>
          )}

          {eventos.length > 0 && (
            <div>
              <div className="mb-1.5 text-caption font-medium text-muted-foreground">Últimas movimentações</div>
              <ol className="space-y-2 border-l pl-3">
                {eventos.map((e, i) => (
                  <li key={i} className="text-body">
                    <span className="text-caption text-muted-foreground tabular">
                      {br(e.data.slice(0, 10))} · {e.autor}
                    </span>
                    <span className="block">{e.texto}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {info.noKanban && (
          <div className="flex justify-end border-t px-5 py-3">
            <Link href={`/kanban?demanda=${encodeURIComponent(info.protocolo)}`} className={buttonVariants({ size: "sm" })}>
              Abrir no Kanban <ArrowUpRight />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
