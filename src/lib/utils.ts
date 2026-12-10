import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Ensina o tailwind-merge que text-caption/body/heading/metric são tamanhos de fonte
// (tokens do globals.css). Sem isso ele os trata como cor e remove, por exemplo,
// o text-primary-foreground do Button size="sm".
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["caption", "body", "heading", "metric"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
