import type { Metadata } from "next";
import { AppShell, CabecalhoPagina } from "@/components/shell";
import { QuadroKanban } from "@/components/kanban/quadro-kanban";

export const metadata: Metadata = { title: "Kanban de demandas · MRE 360" };

export default function KanbanPage() {
  return (
    <AppShell trilha={["Operação", "Kanban de demandas"]}>
      <CabecalhoPagina
        titulo="Kanban de demandas"
        descricao="Regional Sul · arraste os cartões entre etapas ou níveis. Escalonar e encerrar pedem justificativa e evidência."
      />
      <QuadroKanban />
    </AppShell>
  );
}
