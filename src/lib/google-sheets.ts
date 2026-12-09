import { createSign } from "node:crypto";

/**
 * Leitura mínima da API do Google Sheets com conta de serviço (sem dependências).
 * Variáveis (só no servidor, nunca NEXT_PUBLIC_):
 *   GOOGLE_SHEETS_ID              id da planilha privada
 *   GOOGLE_SERVICE_ACCOUNT_JSON   conteúdo do arquivo JSON da conta de serviço (texto ou base64)
 */
type ContaServico = { client_email: string; private_key: string; token_uri?: string };

export const sheetsConfigurado = () => Boolean(process.env.GOOGLE_SHEETS_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);

function conta(): ContaServico {
  const bruto = process.env.GOOGLE_SERVICE_ACCOUNT_JSON!.trim();
  const texto = bruto.startsWith("{") ? bruto : Buffer.from(bruto, "base64").toString("utf-8");
  return JSON.parse(texto) as ContaServico;
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function tokenDeAcesso(): Promise<string> {
  const c = conta();
  const tokenUri = c.token_uri ?? "https://oauth2.googleapis.com/token";
  const agora = Math.floor(Date.now() / 1000);
  const corpo = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({
      iss: c.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      aud: tokenUri,
      iat: agora,
      exp: agora + 3600,
    }),
  )}`;
  const assinatura = createSign("RSA-SHA256").update(corpo).sign(c.private_key.replace(/\\n/g, "\n"));
  const r = await fetch(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${corpo}.${b64url(assinatura)}` }),
  });
  if (!r.ok) throw new Error(`Google OAuth: HTTP ${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

export type Celula = string | number | boolean;

/** Lê várias abas inteiras. Devolve { aba: linhas[][] } (a 1ª linha é o cabeçalho). */
export async function lerAbas(abas: string[]): Promise<Record<string, Celula[][]>> {
  const id = process.env.GOOGLE_SHEETS_ID!;
  const qs = new URLSearchParams({ valueRenderOption: "UNFORMATTED_VALUE", majorDimension: "ROWS" });
  for (const a of abas) qs.append("ranges", `'${a}'`);
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values:batchGet?${qs}`, {
    headers: { authorization: `Bearer ${await tokenDeAcesso()}` },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Google Sheets: HTTP ${r.status}`);
  const { valueRanges } = (await r.json()) as { valueRanges: { values?: Celula[][] }[] };
  return Object.fromEntries(abas.map((a, i) => [a, valueRanges[i]?.values ?? []]));
}

/** Converte linhas (cabeçalho + dados) em objetos. Células vazias viram null. */
export function paraObjetos(linhas: Celula[][]): Record<string, Celula | null>[] {
  const [cab, ...dados] = linhas;
  if (!cab) return [];
  return dados.map((l) => Object.fromEntries(cab.map((c, i) => [String(c), l[i] === undefined || l[i] === "" ? null : l[i]])));
}
