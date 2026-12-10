import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configSupabase } from "./config";

/** Rotas abertas sem login. */
const PUBLICAS = ["/login", "/auth"];

/**
 * Renova a sessão do Supabase a cada requisição e manda para /login quem não estiver autenticado.
 * Sem variáveis do Supabase, deixa tudo passar (modo demonstração).
 */
export async function atualizarSessao(request: NextRequest) {
  const cfg = configSupabase();
  if (!cfg) return NextResponse.next({ request });

  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(cfg.url, cfg.chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });

  // Não colocar código entre a criação do cliente e esta chamada (recomendação do Supabase).
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const publica = PUBLICAS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!logado && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return redirecionar(url, resposta);
  }
  if (logado && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirecionar(url, resposta);
  }
  return resposta;
}

// Mantém os cookies de sessão renovados também no redirecionamento.
function redirecionar(url: URL, base: NextResponse) {
  const r = NextResponse.redirect(url);
  base.cookies.getAll().forEach((c) => r.cookies.set(c));
  return r;
}
