import type { Metadata } from "next";
import { PaginaMapaCalorClient } from "@/components/mapa/mapa-client";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = { title: "Mapa de calor · MRE 360" };

export default function MapaDeCalorPage() {
  return (
    <AppShell trilha={["Gestão", "Mapa de calor"]}>
      <PaginaMapaCalorClient />
    </AppShell>
  );
}
