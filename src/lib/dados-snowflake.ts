import { get } from "@vercel/blob";
import { cacheLife, cacheTag } from "next/cache";
import backlogExemplo from "@/data/anexo-iv-backlog.json";
import fechadosExemplo from "@/data/anexo-iv.json";
import sinaisExemplo from "@/data/sinais-snowflake.json";
import type { DadosBacklog, DadosFechados, SinaisSnowflake } from "@/lib/tipos-snowflake";

/**
 * Dados exportados do Snowflake pelo container Docker (scripts/exportar_snowflake.py --enviar-blob).
 * Ficam num Vercel Blob privado, na pasta "snowflake/". Se o Blob não estiver configurado, estiver vazio
 * ou der erro, a página usa os arquivos de exemplo de src/data (sem dado real no repositório).
 */
export const PASTA_BLOB = "snowflake";
export const TAG_SNOWFLAKE = "snowflake";

async function lerBlob<T>(arquivo: string, exemplo: T): Promise<T> {
  "use cache";
  cacheTag(TAG_SNOWFLAKE);
  // Revalida a cada 15 min (a exportação roda a cada 3 h). O exportador também chama /api/revalidar.
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });

  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return exemplo;
  try {
    const r = await get(`${PASTA_BLOB}/${arquivo}`, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return exemplo;
    return JSON.parse(await new Response(r.stream).text()) as T;
  } catch (e) {
    console.error(`[dados-snowflake] falha ao ler ${arquivo} do Blob; usando exemplo.`, e);
    return exemplo;
  }
}

/** Mapa de calor: contagens por município (reclamações, grandes clientes, Anexo IV). */
export const carregarSinais = () => lerBlob<SinaisSnowflake>("sinais-snowflake.json", sinaisExemplo as SinaisSnowflake);

/** Anexo IV fechados: mês × município × serviço. */
export const carregarFechados = () => lerBlob<DadosFechados>("anexo-iv.json", fechadosExemplo as DadosFechados);

/** Anexo IV pendentes (Backlog e Notas e prazos): uma linha por nota. */
export const carregarBacklog = () => lerBlob<DadosBacklog>("anexo-iv-backlog.json", backlogExemplo as unknown as DadosBacklog);
