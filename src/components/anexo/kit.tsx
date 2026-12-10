import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const fmt = (n: number) => n.toLocaleString("pt-BR");
export const fmtPct = (v: number) => `${v.toFixed(1).replace(".", ",")}%`;
export const fmtBRL = (v: number, compacto = false) =>
  compacto && Math.abs(v) >= 1000
    ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: compacto ? 0 : 2 });
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const rotuloMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
export const titulo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export function soma<T>(linhas: T[], chave: (l: T) => string, valor: (l: T) => number) {
  const m = new Map<string, number>();
  for (const l of linhas) m.set(chave(l), (m.get(chave(l)) ?? 0) + valor(l));
  return [...m.entries()].map(([k, v]) => ({ chave: k, valor: v })).sort((a, b) => b.valor - a.valor);
}

export function Indicador({
  rotulo,
  valor,
  detalhe,
  Icone,
  tom = "neutro",
}: {
  rotulo: string;
  valor: string;
  detalhe: React.ReactNode;
  Icone: LucideIcon;
  tom?: "neutro" | "sucesso" | "atencao" | "critico";
}) {
  const chip = {
    neutro: "bg-navy-50 text-navy-700",
    sucesso: "bg-success-bg text-success",
    atencao: "bg-warning-bg text-warning",
    critico: "bg-destructive-bg text-destructive",
  }[tom];
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-caption font-medium text-muted-foreground">{rotulo}</span>
        <span className={cn("grid size-7 place-items-center rounded-md", chip)}>
          <Icone className="size-4" />
        </span>
      </div>
      <p className="mt-2 text-metric font-semibold tracking-tight tabular">{valor}</p>
      <p className="mt-0.5 text-caption text-muted-foreground">{detalhe}</p>
    </Card>
  );
}

/** Lista de barras horizontais (série única). */
export function ListaBarras({
  itens,
  formato = fmt,
  max,
  tom = "bg-navy-700",
  colunaRotulo = "10rem",
}: {
  itens: { chave: string; valor: number; detalhe?: string }[];
  formato?: (v: number) => string;
  max?: number;
  tom?: string;
  colunaRotulo?: string;
}) {
  const m = max ?? Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="space-y-2">
      {itens.map((i) => (
        <li
          key={i.chave}
          className="group grid items-center gap-3 text-body"
          style={{ gridTemplateColumns: `min(${colunaRotulo}, 36%) minmax(2rem, 1fr) auto` }}
          title={`${i.chave}: ${formato(i.valor)}${i.detalhe ? ` · ${i.detalhe}` : ""}`}
        >
          <span className="truncate text-muted-foreground group-hover:text-foreground">{i.chave}</span>
          <span className="h-4">
            <span className={cn("block h-full rounded-r-[4px] opacity-90 group-hover:opacity-100", tom)} style={{ width: `${Math.max((i.valor / m) * 100, 1)}%` }} />
          </span>
          <span className="text-right font-medium tabular">
            {formato(i.valor)}
            {i.detalhe && <span className="block text-caption font-normal text-muted-foreground sm:ml-1.5 sm:inline">{i.detalhe}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TituloSecao({ titulo, descricao }: { titulo: string; descricao?: string }) {
  return (
    <div className="pt-2">
      <h2 className="text-title font-semibold">{titulo}</h2>
      {descricao && <p className="text-caption text-muted-foreground">{descricao}</p>}
    </div>
  );
}
