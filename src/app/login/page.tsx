import type { Metadata } from "next";
import { Suspense } from "react";
import { configSupabase } from "@/lib/supabase/config";
import { FormLogin } from "./form-login";

export const metadata: Metadata = { title: "Entrar · MRE 360" };

export default function LoginPage() {
  const configurado = configSupabase() !== null;
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Faixa institucional */}
      <aside className="relative hidden overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-md bg-white/10 text-[13px] font-bold ring-1 ring-white/15">360</span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold">MRE 360</span>
            <span className="block text-[11px] text-white/60">Gestão de Relacionamento</span>
          </span>
        </div>
        <div className="mt-auto max-w-md space-y-3">
          <span className="block h-1 w-12 rounded bg-brand-green" />
          <h2 className="text-2xl font-semibold tracking-tight">Central de Gestão de Relacionamento</h2>
          <p className="text-body text-white/70">
            Gestão, resolutividade e resposta ao cliente em toda a cadeia · Regional Sul.
          </p>
        </div>
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full bg-brand-green/10" />
      </aside>

      {/* Formulário */}
      <main className="flex items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <span className="mb-4 grid size-10 place-items-center rounded-md bg-navy-950 text-[13px] font-bold text-white lg:hidden">360</span>
            <h1 className="text-heading font-semibold tracking-tight text-foreground">Entrar</h1>
            <p className="text-body text-muted-foreground">Use o e-mail e a senha cadastrados pelo administrador.</p>
          </div>
          <Suspense>
            <FormLogin configurado={configurado} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
