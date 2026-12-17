"use client";

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExtrairBase } from "@/components/extrair-base";
import { Campo, Campos, linhaClicavel, Modal, Vazio } from "@/components/popup-detalhes";
import { base as criarBase } from "@/lib/exportar";
import { MUNICIPIO_POR_CHAVE } from "@/lib/radar";
import type { LinhaBacklog } from "@/lib/tipos-snowflake";
import { cn } from "@/lib/utils";
import { fmt, fmtBRL, fmtPct } from "./kit";

export const nomeMunicipio = (chave: string) => MUNICIPIO_POR_CHAVE.get(chave)?.nome ?? chave;
const fmtData = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : null);
const diasEntre = (de: string, ate: string) => Math.round((new Date(`${ate}T00:00:00`).getTime() - new Date(`${de.slice(0, 10)}T00:00:00`).getTime()) / 86400000);

/** Situação do prazo regulatório na data-base da exportação. */
export function situacaoNota(n: LinhaBacklog, dataBase: string) {
  if (n.foraPrazo) return { rotulo: "Fora do prazo", variant: "destructive" as const };
  const faltam = n.prazo ? -diasEntre(n.prazo, dataBase) : null;
  if (faltam === 0) return { rotulo: "Vence hoje", variant: "warning" as const };
  if (faltam !== null && faltam > 0 && faltam <= 5) return { rotulo: `Vence em ${faltam} d`, variant: "warning" as const };
  return { rotulo: "No prazo", variant: "success" as const };
}

const simNao = (v: boolean) => (v ? "Sim" : "Não");
const ou = (v: string | null | undefined) => (v ? v : <Vazio />);

/** Todos os campos de uma nota pendente do Anexo IV (base ANEXOIV_PENDENTES_BASE). */
function DetalheNota({ n, dataBase }: { n: LinhaBacklog; dataBase: string }) {
  const emAberto = n.abertura ? Math.max(diasEntre(n.abertura, dataBase), 0) : null;
  const faltam = n.prazo && !n.foraPrazo ? -diasEntre(n.prazo, dataBase) : null;
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Destaque rotulo="Multa" valor={fmtBRL(n.valorMulta)} tom={n.foraPrazo && n.valorMulta > 0 ? "text-destructive" : undefined} />
        <Destaque rotulo={n.foraPrazo ? "Dias de atraso" : "Dias para vencer"} valor={n.foraPrazo ? fmt(n.diasAtraso) : faltam !== null ? fmt(faltam) : "—"} />
        <Destaque rotulo="Dias em aberto" valor={emAberto !== null ? fmt(emAberto) : "—"} />
      </div>
      <Campos>
        <Campo rotulo="Município">{nomeMunicipio(n.municipio)}</Campo>
        <Campo rotulo="Serviço">{n.servico}</Campo>
        <Campo rotulo="Grupo">{ou(n.grupo)}</Campo>
        <Campo rotulo="Status CCS">{ou(n.statusCcs)}</Campo>
        <Campo rotulo="Gerência">{ou(n.gerencia)}</Campo>
        <Campo rotulo="Carteira">{ou(n.carteira)}</Campo>
        <Campo rotulo="Giro">{ou(n.giro)}</Campo>
        <Campo rotulo="Medida pendente">{ou(n.medida)}</Campo>
        <Campo rotulo="Abertura">{ou(fmtData(n.abertura))}</Campo>
        <Campo rotulo="Prazo regulatório">{ou(fmtData(n.prazo))}</Campo>
        <Campo rotulo="Obra">{simNao(n.obra)}</Campo>
        <Campo rotulo="Pendência de manutenção">{simNao(n.manutencao)}</Campo>
      </Campos>
      <p className="text-caption text-muted-foreground">Situação na data-base {fmtData(dataBase)} (última exportação do Snowflake).</p>
    </>
  );
}

function Destaque({ rotulo, valor, tom }: { rotulo: string; valor: string; tom?: string }) {
  return (
    <div className="rounded-md border bg-muted/40 px-3 py-2">
      <div className="text-caption text-muted-foreground">{rotulo}</div>
      <div className={cn("text-title font-semibold tabular", tom)}>{valor}</div>
    </div>
  );
}

function SobreNota({ n, dataBase }: { n: LinhaBacklog; dataBase: string }) {
  const s = situacaoNota(n, dataBase);
  return (
    <>
      <span className="text-caption font-semibold text-azul-800 tabular">Nota {n.nota}</span>
      <Badge variant={s.variant}>{s.rotulo}</Badge>
      {n.obra && <Badge variant="info">Obra</Badge>}
      {n.manutencao && <Badge variant="warning">Manutenção</Badge>}
    </>
  );
}

/** Popup com os detalhes de uma nota do Anexo IV. */
export function PopupNota({ nota, dataBase, onFechar }: { nota: LinhaBacklog | null; dataBase: string; onFechar: () => void }) {
  if (!nota) return null;
  return (
    <Modal aberto onFechar={onFechar} titulo={nota.servico} sobretitulo={<SobreNota n={nota} dataBase={dataBase} />}>
      <DetalheNota n={nota} dataBase={dataBase} />
    </Modal>
  );
}

export type Quebra = { titulo: string; linhas: { chave: string; total: number; fora: number }[] };
export type Grupo = {
  titulo: string;
  sobretitulo?: React.ReactNode;
  /** números principais do grupo */
  resumo?: { rotulo: string; valor: string; tom?: string }[];
  /** campos descritivos (ex.: dados do município) */
  campos?: { rotulo: string; valor: React.ReactNode }[];
  /** tabelas pequenas de composição (por serviço, por mês…) */
  quebras?: Quebra[];
  /** conteúdo extra antes das notas (ex.: demandas do MRE) */
  extra?: React.ReactNode;
  /** notas pendentes por trás da linha; clicar abre o detalhe da nota */
  notas?: LinhaBacklog[];
  tituloNotas?: string;
  /** abre a lista já filtrada nas notas fora do prazo (ex.: clique em "213 fora") */
  soFora?: boolean;
  /** nome do arquivo do botão Extrair base (sem extensão) */
  arquivo?: string;
};

const LIMITE_NOTAS = 100;

/** Colunas do CSV de notas pendentes (mesmas do Extrair base do Backlog). */
export function baseNotas(nome: string, arquivo: string, notas: LinhaBacklog[], dataBase: string) {
  return criarBase(nome, arquivo, notas, [
    { titulo: "Nota", valor: (l) => l.nota },
    { titulo: "Município", valor: (l) => nomeMunicipio(l.municipio) },
    { titulo: "Serviço", valor: (l) => l.servico },
    { titulo: "Grupo", valor: (l) => l.grupo },
    { titulo: "Status CCS", valor: (l) => l.statusCcs },
    { titulo: "Gerência", valor: (l) => l.gerencia },
    { titulo: "Obra", valor: (l) => l.obra },
    { titulo: "Manutenção", valor: (l) => l.manutencao },
    { titulo: "Medida pendente", valor: (l) => l.medida },
    { titulo: "Carteira", valor: (l) => l.carteira },
    { titulo: "Giro", valor: (l) => l.giro },
    { titulo: "Abertura", valor: (l) => l.abertura },
    { titulo: "Prazo", valor: (l) => l.prazo },
    { titulo: "Situação do prazo", valor: (l) => situacaoNota(l, dataBase).rotulo },
    { titulo: "Fora do prazo", valor: (l) => l.foraPrazo },
    { titulo: "Dias de atraso", valor: (l) => l.diasAtraso },
    { titulo: "Valor da multa (R$)", valor: (l) => l.valorMulta },
  ]);
}

const arquivoDe = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/**
 * Grupo pronto para uma visão agregada (barra, cartão, faixa…): resumo com quantidade,
 * fora do prazo, multa e % fora, e a lista das notas que formam o número clicado.
 */
export function grupoDeNotas(
  titulo: string,
  notas: LinhaBacklog[],
  { visao, soFora, quebras }: { visao?: string; soFora?: boolean; quebras?: Quebra[] } = {},
): Grupo {
  const fora = notas.filter((n) => n.foraPrazo);
  const multa = fora.reduce((a, n) => a + n.valorMulta, 0);
  return {
    titulo,
    sobretitulo: visao ? <span className="text-caption font-semibold text-azul-800">{visao}</span> : undefined,
    resumo: [
      { rotulo: "Notas", valor: fmt(notas.length) },
      { rotulo: "Fora do prazo", valor: fmt(fora.length), tom: fora.length ? "text-destructive" : undefined },
      { rotulo: "Multa potencial", valor: fmtBRL(multa, true), tom: multa ? "text-destructive" : undefined },
      { rotulo: "% fora", valor: fmtPct(notas.length ? (fora.length / notas.length) * 100 : 0) },
    ],
    quebras,
    notas,
    tituloNotas: "Notas",
    soFora,
    arquivo: `notas-${arquivoDe(`${visao ? `${visao} ` : ""}${titulo}`)}`,
  };
}

type Filtro = "todas" | "fora" | "prazo";

/**
 * Popup de uma linha agregada (município, mês, giro…): resumo, composição e a lista
 * das notas por trás dela. Clicar numa nota mostra todos os campos, com "Voltar".
 */
export function PopupGrupo({ grupo, dataBase, onFechar }: { grupo: Grupo | null; dataBase: string; onFechar: () => void }) {
  const [nota, setNota] = useState<LinhaBacklog | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [limite, setLimite] = useState(LIMITE_NOTAS);
  // Novo grupo aberto: volta para a lista, no filtro pedido pela visão clicada.
  const [anterior, setAnterior] = useState<Grupo | null>(null);
  if (grupo !== anterior) {
    setAnterior(grupo);
    setNota(null);
    setFiltro(grupo?.soFora ? "fora" : "todas");
    setLimite(LIMITE_NOTAS);
  }
  const fechar = () => {
    setNota(null);
    onFechar();
  };
  if (!grupo) return null;

  if (nota)
    return (
      <Modal
        aberto
        onFechar={fechar}
        largura="max-w-2xl"
        titulo={nota.servico}
        sobretitulo={<SobreNota n={nota} dataBase={dataBase} />}
        acoes={
          <button onClick={() => setNota(null)} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-caption font-medium text-azul-700 hover:bg-muted">
            <ArrowLeft className="size-3.5" /> Voltar
          </button>
        }
      >
        <DetalheNota n={nota} dataBase={dataBase} />
      </Modal>
    );

  const todas = [...(grupo.notas ?? [])].sort((a, b) => Number(b.foraPrazo) - Number(a.foraPrazo) || b.valorMulta - a.valorMulta);
  const qtdFora = todas.filter((n) => n.foraPrazo).length;
  const notas = filtro === "fora" ? todas.filter((n) => n.foraPrazo) : filtro === "prazo" ? todas.filter((n) => !n.foraPrazo) : todas;
  const rotuloFiltro = { todas: "", fora: " · fora do prazo", prazo: " · no prazo" }[filtro];
  const opcoes: { id: Filtro; rotulo: string; qtd: number }[] = [
    { id: "todas", rotulo: "Todas", qtd: todas.length },
    { id: "fora", rotulo: "Fora do prazo", qtd: qtdFora },
    { id: "prazo", rotulo: "No prazo", qtd: todas.length - qtdFora },
  ];
  return (
    <Modal aberto onFechar={fechar} largura="max-w-2xl" titulo={grupo.titulo} sobretitulo={grupo.sobretitulo}>
      {grupo.resumo && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {grupo.resumo.map((r) => (
            <Destaque key={r.rotulo} {...r} />
          ))}
        </div>
      )}
      {grupo.campos && (
        <Campos>
          {grupo.campos.map((c) => (
            <Campo key={c.rotulo} rotulo={c.rotulo}>
              {c.valor}
            </Campo>
          ))}
        </Campos>
      )}
      {grupo.quebras?.map((q) => (
        <div key={q.titulo}>
          <div className="mb-1.5 text-caption font-medium text-muted-foreground">{q.titulo}</div>
          <table className="w-full text-body">
            <thead>
              <tr className="border-b text-caption text-muted-foreground">
                <th className="py-1 text-left font-medium" />
                <th className="py-1 text-right font-medium">Total</th>
                <th className="py-1 text-right font-medium">Fora do prazo</th>
                <th className="py-1 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {q.linhas.map((l) => (
                <tr key={l.chave} className="border-b last:border-0">
                  <td className="max-w-0 truncate py-1.5 pr-2" title={l.chave}>{l.chave}</td>
                  <td className="w-16 py-1.5 text-right tabular">{fmt(l.total)}</td>
                  <td className="w-24 py-1.5 text-right tabular">{fmt(l.fora)}</td>
                  <td className="w-16 py-1.5 text-right font-medium tabular">{fmtPct(l.total ? (l.fora / l.total) * 100 : 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {grupo.extra}
      {grupo.notas && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar notas">
              <span className="mr-1 text-caption font-medium text-muted-foreground">{grupo.tituloNotas ?? "Notas pendentes"}</span>
              {opcoes.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={filtro === o.id}
                  onClick={() => {
                    setFiltro(o.id);
                    setLimite(LIMITE_NOTAS);
                  }}
                  className={cn(
                    "h-7 rounded-full border px-2.5 text-caption font-medium transition-colors",
                    filtro === o.id
                      ? o.id === "fora"
                        ? "border-destructive bg-destructive text-white"
                        : "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {o.rotulo} <span className="tabular opacity-80">{fmt(o.qtd)}</span>
                </button>
              ))}
            </div>
            <ExtrairBase
              size="sm"
              bases={() => [baseNotas(`${grupo.titulo}${rotuloFiltro}`, `${grupo.arquivo ?? "notas"}${filtro === "todas" ? "" : `-${filtro}`}`, notas, dataBase)]}
            />
          </div>
          {notas.length ? (
            <>
              <ul className="divide-y rounded-md border">
                {notas.slice(0, limite).map((n, i) => {
                  const s = situacaoNota(n, dataBase);
                  const p = linhaClicavel(() => setNota(n), `Ver detalhes da nota ${n.nota}`);
                  return (
                    <li key={`${n.nota}-${i}`} {...p} className={cn(p.className, "grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2 hover:bg-muted/50")}>
                      <span className="min-w-0">
                        <span className="block text-caption font-semibold text-azul-800 tabular">
                          {n.nota} <span className="font-normal text-muted-foreground">· {nomeMunicipio(n.municipio)} · {n.statusCcs}</span>
                        </span>
                        <span className="block truncate text-body" title={n.servico}>{n.servico}</span>
                        {n.medida && <span className="block truncate text-caption text-muted-foreground" title={n.medida}>{n.medida}</span>}
                      </span>
                      <span className="text-right">
                        <Badge variant={s.variant}>{n.foraPrazo && n.diasAtraso > 0 ? `${s.rotulo} · ${fmt(n.diasAtraso)} d` : s.rotulo}</Badge>
                        <span className="mt-0.5 block text-caption font-medium tabular">{fmtBRL(n.valorMulta)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex items-center justify-between gap-2 text-caption text-muted-foreground">
                <span className="tabular">
                  Mostrando {fmt(Math.min(limite, notas.length))} de {fmt(notas.length)} · clique numa nota para ver todos os detalhes
                </span>
                {notas.length > limite && (
                  <Button variant="outline" size="sm" onClick={() => setLimite((l) => l + 200)}>
                    Mostrar mais {fmt(Math.min(200, notas.length - limite))}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-md bg-muted/60 px-3 py-4 text-center text-caption text-muted-foreground">Nenhuma nota neste filtro.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
