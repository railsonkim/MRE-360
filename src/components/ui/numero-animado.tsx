"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Número que conta até o valor ao aparecer (padrão "Sliding/Animated Number"
 * da galeria reactcomponents.com, reescrito sem dependências).
 * Respeita "reduzir movimento" do sistema e já renderiza o valor final no servidor.
 */
export function NumeroAnimado({
  valor,
  casas = 0,
  sufixo = "",
  duracao = 700,
  className,
}: {
  valor: number;
  casas?: number;
  sufixo?: string;
  duracao?: number;
  className?: string;
}) {
  const [atual, setAtual] = useState(valor);
  const inicio = useRef<number | null>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let quadro = 0;
    inicio.current = null;
    const passo = (t: number) => {
      inicio.current ??= t;
      const p = Math.min(1, (t - inicio.current) / duracao);
      const suave = 1 - Math.pow(1 - p, 3);
      setAtual(valor * suave);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, duracao]);
  const texto = atual.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  return (
    <span className={className} aria-label={`${valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}${sufixo}`}>
      <span aria-hidden>
        {texto}
        {sufixo}
      </span>
    </span>
  );
}
