import { revalidateTag } from "next/cache";
import { TAG_SNOWFLAKE } from "@/lib/dados-snowflake";

/**
 * Chamado pelo exportador Docker logo após gravar a Planilha Google, para o site mostrar os dados novos
 * sem esperar a revalidação automática (15 min). Protegido por REVALIDAR_TOKEN (variável de ambiente na Vercel).
 */
export async function POST(req: Request) {
  const segredo = process.env.REVALIDAR_TOKEN;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  revalidateTag(TAG_SNOWFLAKE, "max");
  return Response.json({ ok: true });
}
