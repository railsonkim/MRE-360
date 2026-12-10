"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoLogin = { erro?: string; email?: string };

/** Só aceita caminhos internos, para não virar redirecionamento aberto. */
function destinoSeguro(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const supabase = await criarClienteServidor();
  if (!supabase) return { erro: "Login indisponível: o Supabase ainda não foi configurado neste ambiente." };

  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha.", email };

  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    return {
      email,
      erro:
        error.code === "invalid_credentials"
          ? "E-mail ou senha incorretos."
          : error.code === "email_not_confirmed"
            ? "E-mail ainda não confirmado. Fale com o administrador."
            : "Não foi possível entrar agora. Tente novamente.",
    };
  }
  redirect(destinoSeguro(form.get("next")));
}
