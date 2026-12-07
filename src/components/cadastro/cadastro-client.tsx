"use client";

import dynamic from "next/dynamic";

// O cadastro usa data atual e localStorage: renderiza só no navegador.
export const CadastroDemandaClient = dynamic(
  () => import("./cadastro-demanda").then((m) => m.CadastroDemanda),
  {
    ssr: false,
    loading: () => <div className="h-96 animate-pulse rounded-xl border bg-card" />,
  },
);
