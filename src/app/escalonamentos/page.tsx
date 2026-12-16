import type { Metadata } from "next";
import { AppShell } from "@/components/shell";
import { PaginaEscalonamentos } from "@/components/escalonamentos/pagina-escalonamentos";

export const metadata: Metadata = { title: "Escalonamentos · MRE 360" };

export default function EscalonamentosPage() {
  return (
    <AppShell trilha={["Operação", "Escalonamentos"]}>
      <PaginaEscalonamentos />
    </AppShell>
  );
}
