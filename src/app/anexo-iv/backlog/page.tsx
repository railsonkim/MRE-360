import type { Metadata } from "next";
import { PaginaBacklog } from "@/components/anexo/backlog";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Anexo IV · Backlog · MRE 360" };

export default function AnexoIVBacklogPage() {
  return (
    <AppShell trilha={["Gestão", "Anexo IV", "Backlog"]}>
      <PaginaBacklog />
    </AppShell>
  );
}
