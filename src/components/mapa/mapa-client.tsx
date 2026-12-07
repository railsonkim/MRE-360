"use client";

import dynamic from "next/dynamic";

// Usa localStorage (demandas cadastradas) e Leaflet: renderiza só no navegador.
export const PaginaMapaCalorClient = dynamic(() => import("./pagina-mapa").then((m) => m.PaginaMapaCalor), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-lg border bg-card" />,
});
