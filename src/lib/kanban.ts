"use client";

// Quadro Kanban de demandas (Regional Sul). Estado guardado no navegador (localStorage)
// enquanto não há backend. Regras: Fluxo de Governança de Demandas e Especificação Funcional.
import { useSyncExternalStore } from "react";
import { apagarArquivo } from "@/lib/arquivos";
import { NIVEIS, type Nivel } from "@/lib/data";
import type { Criticidade } from "@/lib/radar";
import type { DemandaCadastrada, Evidencia } from "@/lib/store-demandas";
import type { AnexoEscalonamento } from "@/lib/anexos-escalonamento";

/** Etapas do ciclo da demanda (colunas do quadro). */
export const ETAPAS = [
  { id: "nova", titulo: "Nova", descricao: "Cadastrada, aguardando triagem do N1" },
  { id: "tratamento", titulo: "Em tratamento", descricao: "Nível atual tratando e acionando a área executora" },
  { id: "intervencao", titulo: "Aguardando intervenção", descricao: "Escalonada: aguarda decisão do nível acionado" },
  { id: "validacao", titulo: "Em validação", descricao: "Solução registrada: evidência e retorno ao cliente" },
  { id: "encerrada", titulo: "Encerrada", descricao: "Encerrada com evidência e retorno ao cliente" },
] as const;
export type Etapa = (typeof ETAPAS)[number]["id"];

/** Evento do histórico. `anexos`: arquivos enviados junto com um escalonamento. */
export type Evento = { data: string; texto: string; autor: string; anexos?: AnexoEscalonamento[] };

export type DemandaKanban = {
  protocolo: string;
  assunto: string;
  origem: string;
  municipio: string;
  criticidade: Criticidade;
  emergencial?: boolean;
  recebimento: string; // AAAA-MM-DD
  prazo: string; // AAAA-MM-DD
  etapa: Etapa;
  nivel: Nivel;
  /** nível em que foi resolvida (definido ao ir para validação/encerrada) */
  resolvidaEm?: Nivel;
  /** data da solução (congela o consumo do prazo) */
  solucaoData?: string;
  responsavelOriginal: string;
  responsavelAtual: string;
  areaExecutora: string;
  /** número da nota informado no cadastro (ver store-demandas) */
  nota?: string;
  proximaAcao?: string;
  /** fotos e arquivos anexados (miniatura aqui; arquivo inteiro no IndexedDB) */
  evidencias?: Evidencia[];
  historico: Evento[];
};

export const NOME_NIVEL: Record<Nivel, string> = Object.fromEntries(NIVEIS.map((n) => [n.id, n.titulo])) as Record<Nivel, string>;
export const ORDEM_NIVEL: Nivel[] = NIVEIS.map((n) => n.id);

/** Quem responde em cada nível na Regional Sul (ilustrativo). */
export const RESPONSAVEL_NIVEL: Record<Nivel, string> = {
  N1: "Analista de Relacionamento",
  N2: "Líder de Relacionamento",
  N3: "Executivo de Relacionamento",
  N4: "Frederico Nolasco",
  N5: "Superintendência Sul",
  N6: "Estrutura Tática",
};

const DIA = 86_400_000;
const data = (s: string) => new Date(`${s}T00:00:00`);
export const hojeISO = () => new Date().toISOString().slice(0, 10);
export const br = (s: string) => s.split("-").reverse().join("/");

/** % do prazo consumido (0–100+), contado do recebimento ao prazo. */
export function consumo(d: Pick<DemandaKanban, "recebimento" | "prazo" | "solucaoData">, agora = new Date()) {
  const hoje = d.solucaoData ? data(d.solucaoData) : agora;
  const total = Math.max(1, (data(d.prazo).getTime() - data(d.recebimento).getTime()) / DIA);
  const usado = (hoje.getTime() - data(d.recebimento).getTime()) / DIA;
  return Math.max(0, Math.round((usado / total) * 100));
}

/** Nível que a régua de escalonamento exige para o consumo atual (gatilho máximo). */
export function nivelPelaRegua(pct: number): Nivel {
  return [...NIVEIS].reverse().find((n) => pct >= n.gatilho)!.id;
}

export const aberta = (d: DemandaKanban) => d.etapa !== "validacao" && d.etapa !== "encerrada";
export const vencida = (d: DemandaKanban, hoje?: Date) => aberta(d) && consumo(d, hoje) >= 100;

/** A régua já passou do nível atual e a demanda não subiu. */
export function escalonamentoPendente(d: DemandaKanban, hoje?: Date) {
  if (!aberta(d)) return null;
  const alvo = nivelPelaRegua(consumo(d, hoje));
  return ORDEM_NIVEL.indexOf(alvo) > ORDEM_NIVEL.indexOf(d.nivel) ? alvo : null;
}

export function proximoGatilho(d: DemandaKanban) {
  const i = ORDEM_NIVEL.indexOf(d.nivel);
  return i < NIVEIS.length - 1 ? NIVEIS[i + 1] : null;
}

// --------------------------------------------------------------------------
// Dados de exemplo (Regional Sul)
// --------------------------------------------------------------------------
type Semente = [string, string, string, string, Criticidade, string, string, Etapa, Nivel, string, string, Nivel?];
const SEMENTES: Semente[] = [
  ["MRE-2026-00468", "Reforço de rede – Bairro Amapá", "Prefeitura", "Marabá", "Alta", "2026-11-26", "2026-12-20", "intervencao", "N3", "Camila Souza", "Operação e Manutenção"],
  ["MRE-2026-00469", "Qualidade do fornecimento – zona rural", "Ministério Público", "Canaã dos Carajás", "Alta", "2026-11-20", "2026-12-18", "intervencao", "N4", "Rodrigo Alves", "Planejamento da Expansão"],
  ["MRE-2026-00470", "Interrupções recorrentes no alimentador", "ANEEL", "Tucuruí", "Média", "2026-11-30", "2026-12-14", "tratamento", "N2", "Juliana Lima", "Operação e Manutenção"],
  ["MRE-2026-00471", "Faturamento – divergência de leitura", "PROCON", "Parauapebas", "Baixa", "2026-12-04", "2026-12-24", "tratamento", "N1", "Marcos Dias", "Comercial"],
  ["MRE-2026-00472", "Ligação nova – prazo regulatório", "Ouvidoria", "Redenção", "Alta", "2026-11-18", "2026-12-15", "intervencao", "N5", "Renato Silva", "Conexão de Clientes"],
  ["MRE-2026-00473", "Iluminação pública – poda", "Prefeitura", "Parauapebas", "Emergencial", "2026-11-20", "2026-12-05", "intervencao", "N6", "Ana Paula Rocha", "Manutenção de Rede"],
  ["MRE-2026-00474", "Matéria sobre falta de energia", "Imprensa", "Marabá", "Alta", "2026-12-05", "2026-12-12", "tratamento", "N2", "Camila Souza", "Comunicação"],
  ["MRE-2026-00475", "Extensão de rede rural", "Lideranças Comunitárias", "Redenção", "Média", "2026-11-28", "2026-12-28", "tratamento", "N1", "Felipe Moraes", "Planejamento da Expansão"],
  ["MRE-2026-00476", "Oscilação de tensão – vídeo viral", "Influenciadores", "Tucuruí", "Média", "2026-12-08", "2026-12-18", "nova", "N1", "Marcos Dias", "Operação e Manutenção"],
  ["MRE-2026-00477", "Poste danificado em via pública", "Prefeitura", "Xinguara", "Alta", "2026-12-09", "2026-12-16", "nova", "N1", "Juliana Lima", "Manutenção de Rede"],
  ["MRE-2026-00478", "Ressarcimento de danos elétricos", "ANEEL", "Marabá", "Média", "2026-11-10", "2026-12-04", "validacao", "N1", "Juliana Lima", "Comercial", "N1"],
  ["MRE-2026-00479", "Religação após quitação", "PROCON", "Rondon do Pará", "Baixa", "2026-11-25", "2026-12-15", "validacao", "N2", "Felipe Moraes", "Serviço de Rede", "N2"],
  ["MRE-2026-00480", "Deslocamento de rede – obra municipal", "Prefeitura", "Canaã dos Carajás", "Média", "2026-11-01", "2026-12-01", "encerrada", "N3", "Rodrigo Alves", "Expansão de Rede", "N3"],
  ["MRE-2026-00481", "Troca de padrão – escola estadual", "Ministério Público", "Tucumã", "Alta", "2026-11-05", "2026-11-30", "encerrada", "N1", "Ana Paula Rocha", "Serviço de Rede", "N1"],
  ["MRE-2026-00482", "Queda de energia recorrente – hospital", "Ouvidoria", "Conceição do Araguaia", "Emergencial", "2026-12-02", "2026-12-10", "tratamento", "N3", "Renato Silva", "Operação e Manutenção"],
  ["MRE-2026-00467", "Aferição de medidor contestada", "Reclame Aqui", "Dom Eliseu", "Baixa", "2026-11-15", "2026-12-12", "encerrada", "N1", "Marcos Dias", "Comercial", "N1"],
];

// Motivo e pedido de intervenção de exemplo para cada escalonamento (mesmo formato gravado pelo quadro).
const MOTIVOS_EXEMPLO = ["Falta de autonomia", "Impedimento", "Descumprimento de prazo", "Incapacidade de resolução no nível", "Aumento da criticidade"];
const PEDIDO_EXEMPLO: Record<Nivel, string> = {
  N1: "",
  N2: "Remover o impedimento junto à área executora",
  N3: "Mobilizar a área executora e definir data de execução",
  N4: "Priorizar equipe e recursos para a execução",
  N5: "Deliberar a prioridade com as demais superintendências",
  N6: "Definir solução estrutural (obra ou investimento)",
};

function historicoInicial(s: Semente, idx: number): Evento[] {
  const [, , , , , receb, prazo, , nivel, resp] = s;
  const ev: Evento[] = [{ data: receb, texto: "Cadastro e acionamento da área executora", autor: resp }];
  const total = (data(prazo).getTime() - data(receb).getTime()) / DIA;
  const i = ORDEM_NIVEL.indexOf(nivel);
  for (let k = 1; k <= i; k++) {
    const n = NIVEIS[k];
    // escalonado no gatilho da régua; parte dos exemplos sobe com 1–2 dias de atraso
    const atraso = k === i && idx % 3 === 0 ? 2 : k === i && idx % 3 === 1 ? 1 : 0;
    const dia = new Date(data(receb).getTime() + (Math.round((n.gatilho / 100) * total) + atraso) * DIA).toISOString().slice(0, 10);
    const motivo = MOTIVOS_EXEMPLO[(idx + k) % MOTIVOS_EXEMPLO.length];
    ev.push({
      data: dia,
      texto: `Escalonamento ${n.id} – ${n.titulo}: ${motivo}. Intervenção: ${PEDIDO_EXEMPLO[n.id]}`,
      autor: k === 1 ? resp : RESPONSAVEL_NIVEL[NIVEIS[k - 1].id],
    });
  }
  return ev;
}

export const EXEMPLO: DemandaKanban[] = SEMENTES.map((s, idx) => {
  const [protocolo, assunto, origem, municipio, criticidade, recebimento, prazo, etapa, nivel, resp, area, resolvidaEm] = s;
  return {
    protocolo,
    assunto,
    origem,
    municipio,
    criticidade,
    emergencial: criticidade === "Emergencial",
    recebimento,
    prazo,
    etapa,
    nivel,
    resolvidaEm,
    // solução registrada com ~80% do prazo consumido (exemplo)
    solucaoData: resolvidaEm
      ? new Date(data(recebimento).getTime() + 0.8 * (data(prazo).getTime() - data(recebimento).getTime())).toISOString().slice(0, 10)
      : undefined,
    responsavelOriginal: resp,
    responsavelAtual: nivel === "N1" ? resp : RESPONSAVEL_NIVEL[nivel],
    areaExecutora: area,
    historico: historicoInicial(s, idx),
  };
});

/** Converte uma demanda cadastrada em "Nova demanda" para o quadro. */
export function daCadastrada(d: DemandaCadastrada): DemandaKanban {
  return {
    protocolo: d.protocolo,
    assunto: d.assunto,
    origem: d.origem,
    municipio: d.municipioNome,
    criticidade: d.criticidade,
    emergencial: d.emergencial,
    recebimento: d.recebimento.slice(0, 10),
    prazo: d.prazo.slice(0, 10),
    etapa: "nova",
    nivel: "N1",
    responsavelOriginal: d.responsavel,
    responsavelAtual: d.responsavel,
    areaExecutora: d.areaExecutora,
    nota: d.nota || undefined,
    evidencias: d.evidencias,
    historico: [{ data: d.criadoEm.slice(0, 10), texto: "Cadastro da demanda", autor: d.responsavel }],
  };
}

// --------------------------------------------------------------------------
// Armazenamento
// --------------------------------------------------------------------------
const CHAVE = "mre360:kanban";
const VAZIO: DemandaKanban[] = [];
let cache: DemandaKanban[] | null = null;
const ouvintes = new Set<() => void>();

function ler(): DemandaKanban[] {
  if (cache) return cache;
  try {
    const bruto = localStorage.getItem(CHAVE);
    cache = bruto ? (JSON.parse(bruto) as DemandaKanban[]) : EXEMPLO;
  } catch {
    cache = EXEMPLO;
  }
  return cache;
}

/** Grava no navegador. Devolve false se o localStorage estiver cheio (nada é alterado). */
function gravar(lista: DemandaKanban[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    return false;
  }
  cache = lista;
  ouvintes.forEach((o) => o());
  return true;
}

export function useQuadro() {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    ler,
    () => VAZIO,
  );
}

export function salvarDemanda(d: DemandaKanban) {
  const lista = ler();
  const existe = lista.some((x) => x.protocolo === d.protocolo);
  return gravar(existe ? lista.map((x) => (x.protocolo === d.protocolo ? d : x)) : [d, ...lista]);
}

export function restaurarExemplo() {
  // apaga os arquivos anexados no quadro (preserva os que ainda pertencem a um cadastro de "Nova demanda")
  const cadastros = localStorage.getItem("mre360:demandas") ?? "";
  const ids = ler()
    .flatMap((d) => (d.evidencias ?? []).map((e) => e.id))
    .filter((id) => !cadastros.includes(id));
  if (gravar(EXEMPLO)) ids.forEach(apagarArquivo);
}
