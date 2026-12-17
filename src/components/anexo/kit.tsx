import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { linhaClicavel } from "@/components/popup-detalhes";
import { cn } from "@/lib/utils";

export const fmt = (n: number) => n.toLocaleString("pt-BR");
export const fmtPct = (v: number) => `${v.toFixed(1).replace(".", ",")}%`;
export const fmtBRL = (v: number, compacto = false) =>
  // "mi" acima de 1 milhão: mantém o número numa linha nos cartões de indicador (sem vão nos vizinhos).
  compacto && Math.abs(v) >= 1_000_000
    ? `R$ ${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} mi`
    : compacto && Math.abs(v) >= 1000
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
  onAbrir,
}: {
  rotulo: string;
  valor: string;
  detalhe: React.ReactNode;
  Icone: LucideIcon;
  tom?: "neutro" | "sucesso" | "atencao" | "critico";
  /** clicar no cartão abre a lista das notas que formam o número */
  onAbrir?: () => void;
}) {
  const chip = {
    neutro: "bg-azul-50 text-azul-700",
    sucesso: "bg-success-bg text-success",
    atencao: "bg-warning-bg text-warning",
    critico: "bg-destructive-bg text-destructive",
  }[tom];
  const clique = onAbrir && linhaClicavel(onAbrir, `${rotulo}: ver as notas`, "transition-colors hover:border-azul-300 hover:bg-azul-50/40");
  return (
    <Card {...clique} className={cn("p-4", clique?.className)}>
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

export type ItemBarra = {
  chave: string;
  valor: number;
  detalhe?: string;
  /** identificador usado no clique, quando o rótulo mostrado não é a chave (ex.: nome do município) */
  id?: string;
};

/**
 * Lista de barras horizontais (série única).
 * Com `onAbrir`, cada barra vira um botão; com `detalheFora`, o texto do detalhe ("213 fora")
 * abre a mesma lista já filtrada nas notas fora do prazo.
 */
export function ListaBarras({
  itens,
  formato = fmt,
  max,
  tom = "bg-azul-700",
  colunaRotulo = "10rem",
  onAbrir,
  detalheFora,
}: {
  itens: ItemBarra[];
  formato?: (v: number) => string;
  max?: number;
  tom?: string;
  colunaRotulo?: string;
  onAbrir?: (item: ItemBarra, soFora: boolean) => void;
  detalheFora?: boolean;
}) {
  const m = max ?? Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className={cn("space-y-2", onAbrir && "-mx-2 space-y-0.5")}>
      {itens.map((i) => {
        const clique = onAbrir && linhaClicavel(() => onAbrir(i, false), `${i.chave}: ver as notas`, "rounded-md px-2 py-1 hover:bg-muted/70");
        return (
          <li
            key={i.id ?? i.chave}
            {...clique}
            className={cn("group grid items-center gap-3 text-body", clique?.className)}
            style={{ gridTemplateColumns: `min(${colunaRotulo}, 36%) minmax(2rem, 1fr) auto` }}
            title={`${i.chave}: ${formato(i.valor)}${i.detalhe ? ` · ${i.detalhe}` : ""}${onAbrir ? " · clique para ver as notas" : ""}`}
          >
            <span className="truncate text-muted-foreground group-hover:text-foreground">{i.chave}</span>
            <span className="h-4">
              <span className={cn("block h-full rounded-r-[4px] opacity-90 group-hover:opacity-100", tom)} style={{ width: `${Math.max((i.valor / m) * 100, 1)}%` }} />
            </span>
            <span className="text-right font-medium tabular">
              {formato(i.valor)}
              {i.detalhe &&
                (onAbrir && detalheFora ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAbrir(i, true);
                    }}
                    title={`${i.chave}: ver só as notas fora do prazo`}
                    className="block text-caption font-normal text-muted-foreground underline-offset-2 hover:text-destructive hover:underline sm:ml-1.5 sm:inline"
                  >
                    {i.detalhe}
                  </button>
                ) : (
                  <span className="block text-caption font-normal text-muted-foreground sm:ml-1.5 sm:inline">{i.detalhe}</span>
                ))}
            </span>
          </li>
        );
      })}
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

/**
 * Coluna de lista longa ao lado de cartões curtos: no desktop (xl) a altura da linha passa a ser a
 * da coluna vizinha, o cartão ocupa essa altura e a lista rola por dentro, sem deixar vão branco
 * embaixo do vizinho. Em telas menores (colunas empilhadas) a lista fica com altura limitada e rolagem própria,
 * para não virar uma página enorme.
 * Use com CARTAO_ROLAVEL no Card e CONTEUDO_ROLAVEL no CardContent.
 */
export function ColunaRolavel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("relative min-w-0 xl:min-h-[24rem]", className)}>{children}</div>;
}
export const CARTAO_ROLAVEL = "xl:absolute xl:inset-0";
export const CONTEUDO_ROLAVEL = "max-h-[28rem] overflow-y-auto [scrollbar-gutter:stable] xl:max-h-none xl:min-h-0 xl:flex-1";
