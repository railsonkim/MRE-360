import type { Metadata } from "next";
import { PaginaMapaCalorClient } from "@/components/mapa/mapa-client";
import { AppShell } from "@/components/shell";
import { carregarBacklog, carregarSinais } from "@/lib/dados-snowflake";

export const metadata: Metadata = { title: "Mapa de calor · MRE 360" };

export default async function MapaDeCalorPage() {
  const [snowflake, backlog] = await Promise.all([carregarSinais(), carregarBacklog()]);
  return (
    <AppShell trilha={["Gestão", "Mapa de calor"]}>
      <PaginaMapaCalorClient snowflake={snowflake} backlog={backlog} />
    </AppShell>
  );
}
