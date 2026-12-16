// Exportação das bases dos relatórios em CSV pronto para o Excel em português:
// separador ";", vírgula decimal, datas dd/mm/aaaa e BOM UTF-8 (acentos corretos).

export type Valor = string | number | boolean | null | undefined;
export type Coluna<T> = { titulo: string; valor: (linha: T) => Valor };

/** Uma base para download: nome mostrado no botão, nome do arquivo e as linhas já filtradas. */
export type Base = { nome: string; arquivo: string; cabecalho: string[]; linhas: Valor[][] };

export function base<T>(nome: string, arquivo: string, linhas: readonly T[], colunas: Coluna<T>[]): Base {
  return {
    nome,
    arquivo,
    cabecalho: colunas.map((c) => c.titulo),
    linhas: linhas.map((l) => colunas.map((c) => c.valor(l))),
  };
}

const ISO_DATA = /^\d{4}-\d{2}-\d{2}$/;

function celula(v: Valor): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (typeof v === "number") return Number.isFinite(v) ? String(v).replace(".", ",") : "";
  const s = ISO_DATA.test(v) ? v.split("-").reverse().join("/") : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function paraCsv(b: Base): string {
  return [b.cabecalho, ...b.linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Baixa a base como arquivo .csv no navegador. */
export function baixarCsv(b: Base) {
  const blob = new Blob(["﻿", paraCsv(b)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mre360-${b.arquivo}-sul-${hoje()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
