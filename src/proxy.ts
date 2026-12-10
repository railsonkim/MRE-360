import type { NextRequest } from "next/server";
import { atualizarSessao } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return atualizarSessao(request);
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, imagens e a rota de revalidação (protegida por token próprio).
    "/((?!_next/static|_next/image|favicon.ico|api/revalidar|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|csv|json|txt)$).*)",
  ],
};
