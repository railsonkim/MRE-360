import type { Metadata } from "next";
import { PaginaBacklog } from "@/components/anexo/backlog";
import { AppShell } from "@/components/shell";
import { carregarBacklog } from "@/lib/dados-snowflake";

export const metadata: Metadata = { title: "Anexo IV · Backlog · MRE 360" };

export default async function AnexoIVBacklogPage() {
  const dados = await carregarBacklog();
  return (
    <AppShell trilha={["Gestão", "Anexo IV", "Backlog"]}>
      <PaginaBacklog dados={dados} />
    </AppShell>
  );
}
