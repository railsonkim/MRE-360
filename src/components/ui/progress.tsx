import { cn } from "@/lib/utils";

/** Barra fina de progresso (0–100). `tone` define a cor do preenchimento. */
export function Progress({
  value,
  tone = "primary",
  className,
  marker,
}: {
  value: number;
  tone?: "primary" | "success" | "warning" | "destructive";
  className?: string;
  marker?: number;
}) {
  const cor = {
    primary: "bg-navy-700",
    success: "bg-success",
    warning: "bg-warning-mark",
    destructive: "bg-destructive",
  }[tone];
  return (
    <div className={cn("relative h-1.5 w-full rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full", cor)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      {marker !== undefined && (
        <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-foreground/70" style={{ left: `${marker}%` }} aria-hidden />
      )}
    </div>
  );
}
