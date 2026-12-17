"use client";

// Visão de escalonamentos (Regional Sul). Tudo é derivado do estado do Kanban (src/lib/kanban.ts):
// cada escalonamento é um evento do histórico no formato
// "Escalonamento N3 – Executivo: <motivo>. Intervenção: <decisão esperada>. Ações anteriores: <...>".
// Regras: Especificação Funcional (régua 0/30/50/65/80/90%, evidência obrigatória para escalonar)
// e Fluxo de Governança (o responsável original acompanha até o encerramento).
import { NIVEIS, type Nivel } from "@/lib/data";
import { ORDEM_NIVEL, aberta, consumo, daCadastrada, escalonamentoPendente, useQuadro, vencida, type DemandaKanban } from "@/lib/kanban";
import { useDemandas } from "@/lib/store-demandas";
import type { AnexoEscalonamento } from "@/lib/anexos-escalonamento";

const DIA = 86_400_000;
const data = (s: string) => new Date(`${s}T00:00:00`);
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Dias corridos entre duas datas AAAA-MM-DD (b − a). */
export const dias = (a: string, b: string) => Math.round((data(b).getTime() - data(a).getTime()) / DIA);
const hojeLocal = (agora = new Date()) => iso(agora);

export const GATILHO: Record<Nivel, number> = Object.fromEntries(NIVEIS.map((n) => [n.id, n.gatilho])) as Record<Nivel, number>;
export const COR_NIVEL: Record<Nivel, string> = Object.fromEntries(NIVEIS.map((n) => [n.id, n.cor])) as Record<Nivel, string>;
export const SEM_MOTIVO = "Motivo não informado";

/** Data em que a régua atinge o gatilho máximo do nível (recebimento + gatilho% do prazo). */
export function dataGatilho(d: Pick<DemandaKanban, "recebimento" | "prazo">, nivel: Nivel) {
  const total = Math.max(1, dias(d.recebimento, d.prazo));
  return iso(new Date(data(d.recebimento).getTime() + Math.ceil((GATILHO[nivel] / 100) * total) * DIA));
}

const proximo = (n: Nivel): Nivel | null => ORDEM_NIVEL[ORDEM_NIVEL.indexOf(n) + 1] ?? null;

export type RegistroEscalonamento = {
  demanda: DemandaKanban;
  de: Nivel;
  para: Nivel;
  data: string;
  autor: string;
  motivo: string;
  intervencao: string | null;
  acoes: string | null;
  /** arquivos anexados no escalonamento */
  anexos: AnexoEscalonamento[];
  /** % do prazo consumido no dia do escalonamento */
  consumoNaData: number;
  /** data limite da régua para sair do nível de origem */
  limite: string;
  /** dias depois do limite da régua (≤ 0 = dentro da régua) */
  atraso: number;
};

const RE_ESCALONAMENTO = /^Escalonamento (N[1-6]) – [^:]*(?::\s*([\s\S]*))?$/;
const RE_DEVOLUCAO = /^Devolvida ao (N[1-6])/;

function detalhar(resto: string | undefined) {
  if (!resto) return { motivo: SEM_MOTIVO, intervencao: null, acoes: null };
  const [motivo, depois = ""] = resto.split(". Intervenção: ");
  const [intervencao, acoes] = depois.split(". Ações anteriores: ");
  return { motivo: motivo.trim() || SEM_MOTIVO, intervencao: intervencao?.trim() || null, acoes: acoes?.trim() || null };
}

/** Escalonamentos registrados no histórico da demanda, em ordem. */
export function escalonamentosDa(d: DemandaKanban): RegistroEscalonamento[] {
  const lista: RegistroEscalonamento[] = [];
  let atual: Nivel = "N1";
  for (const ev of d.historico) {
    const dev = RE_DEVOLUCAO.exec(ev.texto);
    if (dev) {
      atual = dev[1] as Nivel;
      continue;
    }
    const m = RE_ESCALONAMENTO.exec(ev.texto);
    if (!m) continue;
    const para = m[1] as Nivel;
    if (ORDEM_NIVEL.indexOf(para) <= ORDEM_NIVEL.indexOf(atual)) continue;
    const alvo = proximo(atual) ?? para;
    const limite = dataGatilho(d, alvo);
    lista.push({
      demanda: d,
      de: atual,
      para,
      data: ev.data,
      autor: ev.autor,
      ...detalhar(m[2]),
      anexos: ev.anexos ?? [],
      consumoNaData: consumo({ recebimento: d.recebimento, prazo: d.prazo, solucaoData: ev.data }),
      limite,
      atraso: dias(limite, ev.data),
    });
    atual = para;
  }
  return lista;
}

/** Data em que a demanda chegou ao nível atual (último escalonamento/devolução ou recebimento). */
export function entradaNoNivel(d: DemandaKanban) {
  for (let i = d.historico.length - 1; i >= 0; i--) {
    const t = d.historico[i].texto;
    const m = RE_ESCALONAMENTO.exec(t) ?? RE_DEVOLUCAO.exec(t);
    if (m && m[1] === d.nivel) return d.historico[i].data;
  }
  return d.recebimento;
}

export type Situacao = "vencida" | "pendente" | "aguardando" | "tratamento";

export const SITUACAO: Record<Situacao, { rotulo: string; tom: "destructive" | "warning" | "info" | "neutral" }> = {
  vencida: { rotulo: "Prazo vencido", tom: "destructive" },
  pendente: { rotulo: "Escalonamento pendente", tom: "warning" },
  aguardando: { rotulo: "Aguardando intervenção", tom: "info" },
  tratamento: { rotulo: "Em tratamento no nível", tom: "neutral" },
};

const ORDEM_SITUACAO: Situacao[] = ["vencida", "pendente", "aguardando", "tratamento"];

/** Uma linha da fila de escalonamentos: demanda aberta acima do N1 ou que já devia ter subido. */
export type ItemFila = {
  d: DemandaKanban;
  situacao: Situacao;
  consumo: number;
  /** nível que a régua já exige (escalonamento pendente) */
  exige: Nivel | null;
  /** dias desde o limite da régua para sair do nível atual (> 0 = atrasado) */
  diasAlemRegua: number;
  diasNoNivel: number;
  ultimo: RegistroEscalonamento | null;
  /** próximo nível da régua e a data limite para subir a ele */
  proximo: Nivel | null;
  limite: string | null;
};

export function montarFila(demandas: DemandaKanban[], quando?: Date): ItemFila[] {
  // sem demandas (pré-renderização no servidor) não lê o relógio
  if (!demandas.length) return [];
  const agora = quando ?? new Date();
  const hoje = hojeLocal(agora);
  return demandas
    .filter((d) => aberta(d) && (d.nivel !== "N1" || escalonamentoPendente(d, agora)))
    .map((d) => {
      const exige = escalonamentoPendente(d, agora);
      const prox = proximo(d.nivel);
      const limite = prox ? dataGatilho(d, prox) : null;
      const situacao: Situacao = vencida(d, agora) ? "vencida" : exige ? "pendente" : d.etapa === "intervencao" ? "aguardando" : "tratamento";
      const regs = escalonamentosDa(d);
      return {
        d,
        situacao,
        consumo: consumo(d, agora),
        exige,
        diasAlemRegua: limite ? Math.max(0, dias(limite, hoje)) : 0,
        diasNoNivel: Math.max(0, dias(entradaNoNivel(d), hoje)),
        ultimo: regs.at(-1) ?? null,
        proximo: prox,
        limite,
      };
    })
    .sort((a, b) => ORDEM_SITUACAO.indexOf(a.situacao) - ORDEM_SITUACAO.indexOf(b.situacao) || b.consumo - a.consumo);
}


/** Quantidade na fila de escalonamentos (contador da sidebar). 0 antes de ler o navegador. */
export function useContadorEscalonamentos() {
  const salvas = useQuadro();
  const cadastradas = useDemandas();
  const conhecidos = new Set(salvas.map((d) => d.protocolo));
  const todas = [...cadastradas.filter((c) => !conhecidos.has(c.protocolo)).map(daCadastrada), ...salvas];
  return montarFila(todas).length;
}
