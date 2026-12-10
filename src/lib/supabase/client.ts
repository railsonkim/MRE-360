"use client";

import { createBrowserClient } from "@supabase/ssr";
import { configSupabase } from "./config";

/** Cliente Supabase no navegador. Retorna null sem configuração. */
export function criarClienteNavegador() {
  const cfg = configSupabase();
  return cfg ? createBrowserClient(cfg.url, cfg.chave) : null;
}
