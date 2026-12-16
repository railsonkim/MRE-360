import { cacheLife, cacheTag } from "next/cache";
import backlogExemplo from "@/data/anexo-iv-backlog.json";
import fechadosExemplo from "@/data/anexo-iv.json";
import sinaisExemplo from "@/data/sinais-snowflake.json";
import { bancoConfigurado, lerBanco } from "@/lib/dados-banco";
import { lerAbas, paraObjetos, sheetsConfigurado, type Celula } from "@/lib/google-sheets";
import type { ContagemSnowflake, DadosBacklog, DadosFechados, LinhaBacklog, LinhaFechados, SinaisSnowflake } from "@/lib/tipos-snowflake";

/**
 * Dados reais do Snowflake (Regional Sul), lidos só no servidor, nesta ordem:
 *  1. Banco Supabase (schema snowflake, via public.dados_snowflake + SNOWFLAKE_DADOS_TOKEN);
 *  2. Planilha Google privada do exportador Docker (docker/README.md);
 *  3. arquivos de exemplo de src/data (sem dado real no repositório).
 */
export const TAG_SNOWFLAKE = "snowflake";

type Dados = { sinais: SinaisSnowflake; fechados: DadosFechados; backlog: DadosBacklog };

const EXEMPLO: Dados = {
  sinais: sinaisExemplo as SinaisSnowflake,
  fechados: fechadosExemplo as DadosFechados,
  backlog: backlogExemplo as unknown as DadosBacklog,
};

const num = (v: Celula | null) => (typeof v === "number" ? v : Number(v ?? 0) || 0);
const txt = (v: Celula | null) => (v === null ? "" : String(v));
const txtOuNulo = (v: Celula | null) => (v === null ? null : String(v));
const bool = (v: Celula | null) => v === true || String(v).toUpperCase() === "TRUE";

async function carregarTudo(): Promise<Dados> {
  "use cache";
  cacheTag(TAG_SNOWFLAKE);
  // Revalida a cada 15 min (a exportação roda uma vez por dia). O exportador também chama /api/revalidar.
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });

  if (bancoConfigurado()) {
    try {
      const b = await lerBanco();
      if (b.meta.geradoEm) {
        const geradoEm = b.meta.geradoEm;
        const dias = Number(b.meta.dias ?? 180) || 180;
        const regional = b.meta.regional ?? "SUL";
        return {
          sinais: { geradoEm, dias, regional, municipios: b.municipios },
          fechados: { geradoEm, exemplo: false, dias, linhas: b.fechados },
          backlog: { geradoEm, dataBase: b.meta.dataBase || geradoEm.slice(0, 10), exemplo: false, regional, linhas: b.backlog },
        };
      }
    } catch (e) {
      console.error("[dados-snowflake] falha ao ler o banco Supabase; tentando a planilha.", e);
    }
  }

  if (!sheetsConfigurado()) return EXEMPLO;
  try {
    const abas = await lerAbas(["meta", "sinais", "anexo_iv_fechados", "anexo_iv_backlog"]);
    const meta = Object.fromEntries(paraObjetos(abas.meta).map((m) => [txt(m.chave), m.valor]));
    if (!meta.geradoEm) return EXEMPLO; // planilha ainda sem exportação completa

    const geradoEm = txt(meta.geradoEm);
    const dias = num(meta.dias ?? 180);
    const regional = txt(meta.regional ?? "SUL");

    const municipios: Record<string, ContagemSnowflake> = {};
    for (const s of paraObjetos(abas.sinais)) {
      municipios[txt(s.municipio)] = {
        reclamacoes: num(s.reclamacoes),
        grandesClientes: num(s.grandesClientes),
        anexoIV: num(s.anexoIV),
        anexoIVForaPrazo: num(s.anexoIVForaPrazo),
      };
    }
    const fechados: LinhaFechados[] = paraObjetos(abas.anexo_iv_fechados).map((l) => ({
      mes: txt(l.mes),
      municipio: txt(l.municipio),
      servico: txt(l.servico),
      total: num(l.total),
      foraPrazo: num(l.foraPrazo),
    }));
    const backlog: LinhaBacklog[] = paraObjetos(abas.anexo_iv_backlog).map((l) => ({
      nota: txt(l.nota),
      municipio: txt(l.municipio),
      servico: txt(l.servico),
      grupo: txt(l.grupo),
      statusCcs: txt(l.statusCcs),
      obra: bool(l.obra),
      gerencia: txt(l.gerencia),
      manutencao: bool(l.manutencao),
      medida: txtOuNulo(l.medida),
      carteira: txtOuNulo(l.carteira),
      giro: txtOuNulo(l.giro),
      abertura: txtOuNulo(l.abertura),
      prazo: txtOuNulo(l.prazo),
      diasAtraso: num(l.diasAtraso),
      foraPrazo: bool(l.foraPrazo),
      valorMulta: num(l.valorMulta),
    }));

    return {
      sinais: { geradoEm, dias, regional, municipios },
      fechados: { geradoEm, exemplo: false, dias, linhas: fechados },
      backlog: { geradoEm, dataBase: txt(meta.dataBase) || geradoEm.slice(0, 10), exemplo: false, regional, linhas: backlog },
    };
  } catch (e) {
    console.error("[dados-snowflake] falha ao ler a Planilha Google; usando exemplo.", e);
    return EXEMPLO;
  }
}

/** Mapa de calor: contagens por município (reclamações, grandes clientes, Anexo IV). */
export const carregarSinais = async () => (await carregarTudo()).sinais;

/** Anexo IV fechados: mês × município × serviço. */
export const carregarFechados = async () => (await carregarTudo()).fechados;

/** Anexo IV pendentes (Backlog e Notas e prazos): uma linha por nota. */
export const carregarBacklog = async () => (await carregarTudo()).backlog;
