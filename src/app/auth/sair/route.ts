import { NextResponse } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Logout: encerra a sessão e volta para /login. */
export async function POST(request: Request) {
  const supabase = await criarClienteServidor();
  if (supabase) await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
