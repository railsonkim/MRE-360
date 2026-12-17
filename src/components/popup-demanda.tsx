"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Campo, Campos, Modal } from "@/components/popup-detalhes";
import { ListaAnexos } from "@/components/anexos-escalonamento";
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
  solicitante?: string;
  categoria?: string;
  descricao?: string;
  /** número da nota informado no cadastro */
  nota?: string;
  /** resumo das evidências anexadas (ex.: "2 fotos · 1 e-mail") */
  evidencias?: string;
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
    nota: d.nota,
    proximaAcao: d.proximaAcao,
    historico: d.historico,
    evidencias: d.evidencias ? resumoEvidencias(d.evidencias) : undefined,
    noKanban: true,
  };
}

/** "2 Foto · 1 E-mail" a partir da lista de evidências. */
export function resumoEvidencias(ev: { tipo: string }[]) {
  const m = new Map<string, number>();
  for (const e of ev) m.set(e.tipo, (m.get(e.tipo) ?? 0) + 1);
  return [...m].map(([t, n]) => `${n} ${t}`).join(" · ");
}

const tom = (p: number, encerrada?: boolean) =>
  encerrada ? ("success" as const) : p >= 80 ? ("destructive" as const) : p >= 50 ? ("warning" as const) : ("primary" as const);

/** Popup (modal) com o resumo da demanda. Fecha com Esc, no X ou clicando fora. */
export function PopupDemanda({ info, onFechar }: { info: InfoDemanda | null; onFechar: () => void }) {
  if (!info) return null;
  const nivel = NIVEIS.find((n) => n.id === info.nivel);
  const eventos = (info.historico ?? []).slice(-3).reverse();
  const comAnexos = (info.historico ?? []).filter((e) => e.anexos?.length).reverse();

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo={info.assunto}
      sobretitulo={
        <>
          <span className="text-caption font-semibold text-azul-800 tabular">{info.protocolo}</span>
          <Badge variant={info.encerrada ? "success" : info.consumo >= 100 ? "destructive" : "warning"}>{info.status}</Badge>
        </>
      }
      rodape={
        info.noKanban && (
          <Link href={`/kanban?demanda=${encodeURIComponent(info.protocolo)}`} className={buttonVariants({ size: "sm" })}>
            Abrir no Kanban <ArrowUpRight />
          </Link>
        )
      }
    >
      <div>
        <div className="mb-1.5 flex items-center justify-between text-caption">
          <span className="text-muted-foreground">Prazo consumido</span>
          <span className="font-semibold tabular">
            {info.consumo}% · vence {info.prazo}
          </span>
        </div>
        <Progress value={info.consumo} tone={tom(info.consumo, info.encerrada)} />
      </div>

      <Campos>
        <Campo rotulo="Nível atual">
          {info.nivel}
          {nivel && <span className="font-normal text-muted-foreground"> · {nivel.titulo}</span>}
        </Campo>
        <Campo rotulo="Responsável">{info.responsavel}</Campo>
        <Campo rotulo="Nota">{info.nota ? <span className="tabular">{info.nota}</span> : <span className="font-normal text-muted-foreground">Não informada</span>}</Campo>
        <Campo rotulo="Origem">{info.origem}</Campo>
        <Campo rotulo="Município">{info.municipio}</Campo>
        {info.criticidade && <Campo rotulo="Criticidade">{info.criticidade}</Campo>}
        {info.recebimento && <Campo rotulo="Recebida em">{info.recebimento}</Campo>}
        {info.areaExecutora && <Campo rotulo="Área executora">{info.areaExecutora}</Campo>}
        {info.solicitante && <Campo rotulo="Solicitante">{info.solicitante}</Campo>}
        {info.categoria && <Campo rotulo="Categoria">{info.categoria}</Campo>}
        {info.evidencias !== undefined && <Campo rotulo="Evidências">{info.evidencias || "Nenhuma"}</Campo>}
        {info.descricao && (
          <Campo rotulo="Descrição" largo>
            <span className="font-normal whitespace-pre-line">{info.descricao}</span>
          </Campo>
        )}
      </Campos>

      {info.proximaAcao && (
        <div className="rounded-md border bg-muted/40 px-3 py-2">
          <div className="text-caption text-muted-foreground">Próxima ação</div>
          <div className="text-body">{info.proximaAcao}</div>
        </div>
      )}

      {comAnexos.length > 0 && (
        <div>
          <div className="mb-1.5 text-caption font-medium text-muted-foreground">Anexos dos escalonamentos</div>
          <ul className="space-y-2">
            {comAnexos.map((e, i) => (
              <li key={i}>
                <span className="text-caption text-muted-foreground tabular">
                  {br(e.data.slice(0, 10))} · {e.texto.split(":")[0]} · {e.autor}
                </span>
                <ListaAnexos anexos={e.anexos!} className="mt-1" />
              </li>
            ))}
          </ul>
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
    </Modal>
  );
}
