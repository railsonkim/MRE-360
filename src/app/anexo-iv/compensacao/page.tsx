import type { Metadata } from "next";
import { PaginaCompensacao } from "@/components/anexo/compensacao";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Anexo IV · Compensação · MRE 360" };

export default function AnexoIVCompensacaoPage() {
  return (
    <AppShell trilha={["Gestão", "Anexo IV", "Compensação"]}>
      <PaginaCompensacao />
    </AppShell>
  );
}
