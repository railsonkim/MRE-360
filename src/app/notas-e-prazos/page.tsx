import type { Metadata } from "next";
import { PaginaNotasPrazos } from "@/components/anexo/notas-prazos";
import { AppShell } from "@/components/shell";
import { carregarBacklog } from "@/lib/dados-snowflake";

export const metadata: Metadata = { title: "Notas e prazos · MRE 360" };

export default async function NotasEPrazosPage() {
  const dados = await carregarBacklog();
  return (
    <AppShell trilha={["Operação", "Notas e prazos"]}>
      <PaginaNotasPrazos dados={dados} />
    </AppShell>
  );
}
