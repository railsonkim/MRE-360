import type { Metadata } from "next";
import { DashboardAnexoIV } from "@/components/anexo/dashboard-anexo";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Anexo IV · MRE 360" };

export default function AnexoIVPage() {
  return (
    <AppShell trilha={["Gestão", "Anexo IV"]}>
      <DashboardAnexoIV />
    </AppShell>
  );
}
