"use client";

import { useEffect, useState } from "react";
import { LogOut, TriangleAlert } from "lucide-react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { configSupabase, type Perfil } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

type Estado = { tipo: "carregando" } | { tipo: "demo" } | { tipo: "logado"; perfil: Perfil };

function iniciais(nome: string) {
  const p = nome.split(/[\s@._-]+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}

/** Rodapé do menu lateral: usuário logado, nível (N1–N6) e botão Sair. */
export function UsuarioSessao({ recolhido }: { recolhido: boolean }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });

  useEffect(() => {
    const supabase = criarClienteNavegador();
    if (!supabase) {
      queueMicrotask(() => setEstado({ tipo: "demo" }));
      return;
    }
    let ativo = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user || !ativo) return;
      const { data: p } = await supabase.from("profiles").select("id, nome, email, nivel").eq("id", user.id).maybeSingle();
      if (!ativo) return;
      setEstado({
        tipo: "logado",
        perfil: (p as Perfil | null) ?? { id: user.id, nome: null, email: user.email ?? null, nivel: "N1" },
      });
    })();
    return () => {
      ativo = false;
    };
  }, []);

  if (estado.tipo === "demo") {
    return (
      <div
        className={cn("flex items-center gap-2.5 rounded-md text-white/70", !recolhido && "px-2 py-1.5")}
        title="Login desativado: Supabase não configurado neste ambiente"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-warning/25 text-warning-mark">
          <TriangleAlert className="size-4" />
        </span>
        {!recolhido && (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-body font-medium text-white">Modo demonstração</span>
            <span className="block text-[11px] whitespace-nowrap text-white/55">Login não configurado</span>
          </span>
        )}
      </div>
    );
  }

  const perfil = estado.tipo === "logado" ? estado.perfil : null;
  const nome = perfil?.nome || perfil?.email || "Carregando…";
  return (
    <div className={cn("flex items-center gap-2.5 rounded-md", recolhido ? "flex-col" : "px-2 py-1.5")} title={nome}>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/12 text-caption font-semibold text-white">
        {perfil ? iniciais(nome) : ""}
      </span>
      {!recolhido && (
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-body font-medium text-white">{nome}</span>
          <span className="block text-[11px] whitespace-nowrap text-white/55">
            {perfil ? `Nível ${perfil.nivel} · Regional Sul` : " "}
          </span>
        </span>
      )}
      <form action="/auth/sair" method="post">
        <button
          type="submit"
          className="grid size-8 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white"
          aria-label="Sair"
          title="Sair"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

/** Botão Sair para telas pequenas (o menu lateral fica escondido). Some sem Supabase configurado. */
export function SairCompacto({ className }: { className?: string }) {
  if (!configSupabase()) return null;
  return (
    <form action="/auth/sair" method="post" className={className}>
      <button
        type="submit"
        className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Sair"
        title="Sair"
      >
        <LogOut className="size-4.5" />
      </button>
    </form>
  );
}
