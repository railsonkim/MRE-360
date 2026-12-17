"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Base de todos os popups de detalhe do app (demanda, nota do Anexo IV, município, mês…).
 * Fecha com Esc, no X ou clicando fora; leva o foco para o popup e devolve à linha ao fechar.
 */
export function Modal({
  aberto,
  onFechar,
  titulo,
  sobretitulo,
  acoes,
  rodape,
  largura = "max-w-lg",
  children,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: React.ReactNode;
  /** linha pequena acima do título (protocolo, nota, selos) */
  sobretitulo?: React.ReactNode;
  /** botões ao lado do X (ex.: voltar) */
  acoes?: React.ReactNode;
  rodape?: React.ReactNode;
  largura?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", tecla);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = rolagem;
      anterior?.focus?.();
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;
  // Portal no <body>: assim o fundo escuro cobre a tela toda, mesmo dentro de cartões com transform/overflow.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" onClick={onFechar}>
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className={cn("flex max-h-[90vh] w-full flex-col overflow-hidden rounded-lg border bg-card shadow-lg outline-none", largura)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            {sobretitulo && <div className="flex flex-wrap items-center gap-2">{sobretitulo}</div>}
            <h2 id={`${id}-titulo`} className={cn("text-title font-semibold text-foreground", sobretitulo && "mt-1")}>
              {titulo}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {acoes}
            <button onClick={onFechar} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted" aria-label="Fechar">
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        {rodape && <div className="flex justify-end gap-2 border-t px-5 py-3">{rodape}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Campo({ rotulo, children, largo }: { rotulo: string; children: React.ReactNode; largo?: boolean }) {
  return (
    <div className={cn(largo && "col-span-2")}>
      <dt className="text-caption text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 text-body font-medium break-words text-foreground">{children}</dd>
    </div>
  );
}

/** Grade de campos (rótulo + valor) em duas colunas. */
export function Campos({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-4 gap-y-3">{children}</dl>;
}

/** Valor ausente padrão. */
export const Vazio = () => <span className="font-normal text-subtle-foreground">—</span>;

/**
 * Props para deixar uma linha de tabela (ou item de lista) clicável e acessível pelo teclado:
 * cursor de mão, foco com Tab, Enter/Espaço abrem os detalhes.
 */
export function linhaClicavel(abrir: () => void, rotulo?: string, className?: string) {
  return {
    tabIndex: 0,
    title: rotulo ?? "Clique para ver os detalhes",
    onClick: abrir,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return; // Enter num botão dentro da linha não abre o popup
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        abrir();
      }
    },
    className: cn("cursor-pointer outline-none focus-visible:bg-azul-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", className),
  };
}
