import { cn } from "@/lib/utils";

/**
 * Medidor semicircular (0–100) com marca de meta.
 * Padrão visual inspirado no bloco "Gauge" da galeria reactcomponents.com,
 * reescrito do zero com os tokens da marca (sem código copiado nem dependência nova).
 */
export function Medidor({
  valor,
  meta,
  rotulo,
  tom = "marca",
  className,
}: {
  valor: number;
  meta?: number;
  rotulo?: string;
  tom?: "marca" | "sucesso" | "atencao" | "critico";
  className?: string;
}) {
  const v = Math.min(100, Math.max(0, valor));
  // arco de 180°: raio 40, centro (50,50); comprimento = π·r
  const r = 40;
  const comprimento = Math.PI * r;
  const cor = {
    marca: "stroke-brand-green",
    sucesso: "stroke-success",
    atencao: "stroke-warning-mark",
    critico: "stroke-destructive",
  }[tom];
  const anguloMeta = meta !== undefined ? Math.PI * (1 - Math.min(100, Math.max(0, meta)) / 100) : null;
  return (
    <svg
      viewBox="0 0 100 56"
      role="img"
      aria-label={rotulo ?? `${v.toLocaleString("pt-BR")}%${meta !== undefined ? `, meta ${meta}%` : ""}`}
      className={cn("h-auto w-full", className)}
    >
      <path d="M10 50 A40 40 0 0 1 90 50" fill="none" className="stroke-navy-100" strokeWidth="9" strokeLinecap="round" />
      <path
        d="M10 50 A40 40 0 0 1 90 50"
        fill="none"
        className={cn(cor, "transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none")}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={comprimento}
        strokeDashoffset={comprimento * (1 - v / 100)}
      />
      {anguloMeta !== null && (
        <line
          x1={50 + (r - 7) * Math.cos(anguloMeta)}
          y1={50 - (r - 7) * Math.sin(anguloMeta)}
          x2={50 + (r + 7) * Math.cos(anguloMeta)}
          y2={50 - (r + 7) * Math.sin(anguloMeta)}
          className="stroke-navy-900"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
