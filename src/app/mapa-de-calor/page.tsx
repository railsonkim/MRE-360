import type { Metadata } from "next";
import { PaginaMapaCalorClient } from "@/components/mapa/mapa-client";
import { AppShell } from "@/components/shell";
import { carregarSinais } from "@/lib/dados-snowflake";

export const metadata: Metadata = { title: "Mapa de calor · MRE 360" };

export default async function MapaDeCalorPage() {
  const snowflake = await carregarSinais();
  return (
    <AppShell trilha={["Gestão", "Mapa de calor"]}>
      <PaginaMapaCalorClient snowflake={snowflake} />
    </AppShell>
  );
}
