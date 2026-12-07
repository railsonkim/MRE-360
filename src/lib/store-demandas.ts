"use client";

// Armazena as demandas cadastradas no navegador (localStorage) enquanto não há backend.
import { useSyncExternalStore } from "react";
import type { Criticidade, Origem } from "@/lib/radar";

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
  anexos: string[];
};

const CHAVE = "mre360:demandas";
const VAZIO: DemandaCadastrada[] = [];
let cache: DemandaCadastrada[] | null = null;
const ouvintes = new Set<() => void>();

function ler(): DemandaCadastrada[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as DemandaCadastrada[];
  } catch {
    cache = [];
  }
  return cache;
}

function gravar(lista: DemandaCadastrada[]) {
  cache = lista;
  localStorage.setItem(CHAVE, JSON.stringify(lista));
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
