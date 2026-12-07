import type { Metadata } from "next";
import { CadastroDemandaClient } from "@/components/cadastro/cadastro-client";
import { Cabecalho, MenuLateral, MenuMobile } from "@/components/shell";

export const metadata: Metadata = { title: "Nova Demanda · MRE 360" };

export default function NovaDemandaPage() {
  return (
    <div className="min-h-screen bg-background">
      <Cabecalho />
      <div className="mx-auto flex max-w-[1600px] gap-5 px-4 py-5 lg:px-6">
        <MenuLateral />
        <main className="min-w-0 flex-1 space-y-5">
          <MenuMobile />
          <CadastroDemandaClient />
        </main>
      </div>
    </div>
  );
}
