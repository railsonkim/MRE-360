"use client";

// Armazena as demandas cadastradas no navegador (localStorage) enquanto não há backend.
import { useSyncExternalStore } from "react";
import type { Criticidade, Origem } from "@/lib/radar";

export type TipoEvidencia = "Foto" | "E-mail" | "Documento";

export type Evidencia = {
  id: string;
  tipo: TipoEvidencia;
  nome: string;
  tamanho: number;
  /** miniatura JPEG reduzida (fotos), guardada no localStorage */
  miniatura?: string;
  /** arquivo inteiro guardado no IndexedDB do navegador (ver lib/arquivos.ts) */
  guardado?: boolean;
  /** data e hora do anexo (ISO) */
  data?: string;
  autor?: string;
  /** cabeçalhos lidos de arquivos .eml */
  email?: { de?: string; assunto?: string; data?: string };
};

export type DemandaCadastrada = {
  protocolo: string;
  criadoEm: string;
  origem: Origem;
  solicitante: string;
  municipio: string; // chave do município
  municipioNome: string;
  regional: string;
  assunto: string;
  categoria: string;
  descricao: string;
  criticidade: Criticidade;
  emergencial: boolean;
  recebimento: string;
  prazo: string;
  responsavel: string;
  areaExecutora: string;
  /** Número da nota (ex.: nota SAP 3000615917). Opcional; base de uma funcionalidade futura. */
  nota?: string;
  evidencias: Evidencia[];
};

/** Nota: só dígitos, até 12 (as notas do sistema têm 10, ex.: 3000615917). */
export const NOTA_MAX = 12;
export const limparNota = (v: string) => v.replace(/\D/g, "").slice(0, NOTA_MAX);
export function erroNota(v: string): string | undefined {
  const s = v.trim();
  if (!s) return undefined;
  if (!/^\d+$/.test(s)) return "Use só números.";
  if (s.length < 6) return "Nota muito curta: confira o número (mín. 6 dígitos).";
  if (s.length > NOTA_MAX) return `Máximo de ${NOTA_MAX} dígitos.`;
  return undefined;
}

const CHAVE = "mre360:demandas";
const VAZIO: DemandaCadastrada[] = [];
let cache: DemandaCadastrada[] | null = null;
const ouvintes = new Set<() => void>();

function ler(): DemandaCadastrada[] {
  if (cache) return cache;
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as (DemandaCadastrada & { anexos?: string[] })[];
    // compatibilidade com a versão anterior (anexos só com nome)
    cache = bruto.map(({ anexos, ...d }) => ({
      ...d,
      evidencias: d.evidencias ?? (anexos ?? []).map((nome, i) => ({ id: `${d.protocolo}-${i}`, tipo: "Documento" as const, nome, tamanho: 0 })),
    }));
  } catch {
    cache = [];
  }
  return cache;
}

function gravar(lista: DemandaCadastrada[]) {
  cache = lista;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // limite do navegador: guarda sem as miniaturas
    localStorage.setItem(CHAVE, JSON.stringify(lista.map((d) => ({ ...d, evidencias: d.evidencias.map((e) => ({ ...e, miniatura: undefined })) }))));
  }
  ouvintes.forEach((o) => o());
}

export function adicionarDemanda(d: DemandaCadastrada) {
  gravar([d, ...ler()]);
}

export function removerDemanda(protocolo: string) {
  gravar(ler().filter((d) => d.protocolo !== protocolo));
}

export function proximoProtocolo() {
  const ano = new Date().getFullYear();
  const seq = 483 + ler().length; // continua a numeração do exemplo MRE-2026-00482
  return `MRE-${ano}-${String(seq).padStart(5, "0")}`;
}

export function useDemandas() {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    ler,
    () => VAZIO,
  );
}
