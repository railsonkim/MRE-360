/**
 * Variáveis do Supabase. Se não existirem (ex.: preview sem configuração), o login fica desligado
 * e o app continua abrindo, com um aviso na tela.
 * Aceita a chave "anon" (legada) ou a nova "publishable" (sb_publishable_…).
 */
export function configSupabase(): { url: string; chave: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && chave ? { url, chave } : null;
}

export const NIVEIS = ["N1", "N2", "N3", "N4", "N5", "N6"] as const;
export type Nivel = (typeof NIVEIS)[number];

export type Perfil = {
  id: string;
  nome: string | null;
  email: string | null;
  nivel: Nivel;
};
