"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { baixarCsv, type Base } from "@/lib/exportar";
import { fmt } from "@/components/anexo/kit";
import { cn } from "@/lib/utils";

/**
 * Botão "Extrair base": baixa em CSV (abre no Excel) os dados do relatório como estão na tela,
 * com os filtros ativos. `bases` só é chamada no clique. Com mais de uma base, abre um menu.
 */
export function ExtrairBase({
  bases,
  className,
  size = "default",
}: {
  bases: () => Base[];
  className?: string;
  size?: "default" | "sm";
}) {
  const [aberto, setAberto] = useState(false);
  const [lista, setLista] = useState<Base[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const clicar = () => {
    const bs = bases();
    if (bs.length === 1) return baixarCsv(bs[0]);
    setLista(bs);
    setAberto((a) => !a);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <Button
        variant="outline"
        size={size}
        onClick={clicar}
        aria-expanded={aberto || undefined}
        title="Baixar os dados deste relatório em CSV (abre no Excel), com os filtros atuais"
      >
        <Download /> Extrair base
        {aberto && <ChevronDown className="rotate-180" />}
      </Button>
      {aberto && (
        <div role="menu" className="absolute left-0 z-50 sm:left-auto sm:right-0 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-md border bg-card p-1 shadow-lg">
          <p className="px-2.5 pt-1.5 pb-1 text-caption text-muted-foreground">Escolha a base (CSV · filtros atuais)</p>
          {lista.map((b) => (
            <button
              key={b.arquivo}
              role="menuitem"
              type="button"
              onClick={() => {
                baixarCsv(b);
                setAberto(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-body hover:bg-muted"
            >
              <FileSpreadsheet className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1">{b.nome}</span>
              <span className="shrink-0 text-caption text-muted-foreground tabular">{fmt(b.linhas.length)} linhas</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
