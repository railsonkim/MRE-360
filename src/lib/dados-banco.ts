import { configSupabase } from "@/lib/supabase/config";
import type { ContagemSnowflake, LinhaBacklog, LinhaFechados } from "@/lib/tipos-snowflake";

/**
 * Base real do Snowflake gravada no Supabase (schema "snowflake", fora da API REST, RLS ligado).
 * O servidor chama a função public.dados_snowflake(token) com o token secreto SNOWFLAKE_DADOS_TOKEN;
 * sem o token certo a função recusa. Nada disso vai para o navegador.
 */
export function bancoConfigurado() {
  return Boolean(configSupabase() && process.env.SNOWFLAKE_DADOS_TOKEN);
}

type Resposta = {
  meta: Record<string, string>;
  sinais: { municipio: string; reclamacoes: number; grandes_clientes: number; anexo_iv: number; anexo_iv_fora_prazo: number }[];
  fechados: { mes: string; municipio: string; servico: string; total: number; fora_prazo: number }[];
  backlog: {
    nota: string; municipio: string; servico: string; grupo: string; status_ccs: string; obra: boolean;
    gerencia: string; manutencao: boolean; medida: string | null; carteira: string | null; giro: string | null;
    abertura: string | null; prazo: string | null; dias_atraso: number; fora_prazo: boolean; valor_multa: number | string;
  }[];
};

export type DadosBanco = {
  meta: Record<string, string>;
  municipios: Record<string, ContagemSnowflake>;
  fechados: LinhaFechados[];
  backlog: LinhaBacklog[];
};

export async function lerBanco(): Promise<DadosBanco> {
  const cfg = configSupabase();
  const token = process.env.SNOWFLAKE_DADOS_TOKEN;
  if (!cfg || !token) throw new Error("Supabase ou SNOWFLAKE_DADOS_TOKEN não configurados");

  const r = await fetch(`${cfg.url}/rest/v1/rpc/dados_snowflake`, {
    method: "POST",
    headers: { apikey: cfg.chave, Authorization: `Bearer ${cfg.chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = (await r.json()) as Resposta;

  const municipios: Record<string, ContagemSnowflake> = {};
  for (const s of d.sinais) {
    municipios[s.municipio] = {
      reclamacoes: s.reclamacoes,
      grandesClientes: s.grandes_clientes,
      anexoIV: s.anexo_iv,
      anexoIVForaPrazo: s.anexo_iv_fora_prazo,
    };
  }
  return {
    meta: d.meta,
    municipios,
    fechados: d.fechados.map((l) => ({ mes: l.mes, municipio: l.municipio, servico: l.servico, total: l.total, foraPrazo: l.fora_prazo })),
    backlog: d.backlog.map((l) => ({
      nota: l.nota,
      municipio: l.municipio,
      servico: l.servico,
      grupo: l.grupo,
      statusCcs: l.status_ccs,
      obra: l.obra,
      gerencia: l.gerencia,
      manutencao: l.manutencao,
      medida: l.medida,
      carteira: l.carteira,
      giro: l.giro,
      abertura: l.abertura,
      prazo: l.prazo,
      diasAtraso: l.dias_atraso,
      foraPrazo: l.fora_prazo,
      valorMulta: Number(l.valor_multa) || 0,
    })),
  };
}
