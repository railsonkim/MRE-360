import type { Metadata } from "next";
import { PaginaNotasPrazos } from "@/components/anexo/notas-prazos";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Notas e prazos · MRE 360" };

export default function NotasEPrazosPage() {
  return (
    <AppShell trilha={["Operação", "Notas e prazos"]}>
      <PaginaNotasPrazos />
    </AppShell>
  );
}
