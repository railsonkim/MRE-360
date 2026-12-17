import type { Metadata } from "next";
import { PaginaCompensacao } from "@/components/anexo/compensacao";
import { AppShell } from "@/components/shell";
import { carregarBacklog, carregarFechados } from "@/lib/dados-snowflake";

export const metadata: Metadata = { title: "Anexo IV · Compensação · MRE 360" };

export default async function AnexoIVCompensacaoPage() {
  const [fechados, backlog] = await Promise.all([carregarFechados(), carregarBacklog()]);
  return (
    <AppShell trilha={["Gestão", "Anexo IV", "Compensação"]}>
      <PaginaCompensacao fechados={fechados} backlog={backlog} />
    </AppShell>
  );
}
