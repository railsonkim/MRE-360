import type { Metadata } from "next";
import { CadastroDemandaClient } from "@/components/cadastro/cadastro-client";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Nova demanda · MRE 360" };

export default function NovaDemandaPage() {
  return (
    <AppShell trilha={["Operação", "Nova demanda"]}>
      <CadastroDemandaClient />
    </AppShell>
  );
}
