// Índice de risco por município, no mesmo modelo do Radar Equatorial (Mapa de Calor):
//   pontos = Σ peso da fonte × severidade/100
//   índice (0–100) = 50% volume (pontos ÷ maior município) + 50% intensidade (pontos por 10 mil hab. ÷ maior)
//   Crítico: índice ≥ 70 e ≥ 3 sinais · Atenção: índice ≥ 40 e ≥ 3 sinais, ou qualquer sinal do MP
import municipiosJson from "@/data/municipios-pa.json";
import sinaisRadarJson from "@/data/sinais-radar.json";
import sinaisSnowflakeJson from "@/data/sinais-snowflake.json";
import type { SinaisSnowflake } from "@/lib/tipos-snowflake";

export type Municipio = {
  ibge: string;
  nome: string;
  chave: string;
  regional: string;
  lat: number;
  lng: number;
  pop: number;
};

/** O MRE 360 trabalha sempre com a Regional Sul. */
export const REGIONAL = "SUL";
export const REGIONAL_NOME = "Sul";

/** Municípios da Regional Sul (fonte: municipios_pa.csv do Radar). */
export const MUNICIPIOS = (municipiosJson as Municipio[])
  .filter((m) => m.regional === REGIONAL)
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
export const MUNICIPIO_POR_CHAVE = new Map(MUNICIPIOS.map((m) => [m.chave, m]));

const SINAIS_RADAR = sinaisRadarJson as Record<string, { sinais: number; pontos: number }>;

/** Exemplo versionado (vazio). Os dados reais chegam da Planilha Google (src/lib/dados-snowflake.ts). */
export const SNOWFLAKE_EXEMPLO = sinaisSnowflakeJson as SinaisSnowflake;

/** Fontes do mapa de calor. Pesos × severidade seguem o Radar (dTipoFonte); Anexo IV é proposta. */
export const FONTES = {
  mre: { rotulo: "Demandas MRE 360", detalhe: "cadastro de demandas" },
  reclamacoes: { rotulo: "Reclamações fechadas", detalhe: "Snowflake · RECLAMACAO_FECHADA" },
  grandesClientes: { rotulo: "Grandes clientes", detalhe: "Snowflake · RECLAMACAO_FECHADA (MG / grupo A / carteira)" },
  anexoIV: { rotulo: "Anexo IV", detalhe: "Snowflake · ANEXOIV_FECHADAS_BASE" },
  web: { rotulo: "Notícias (web)", detalhe: "coletor do Radar" },
} as const;
export type Fonte = keyof typeof FONTES;

const PONTO_SF = {
  reclamacao: (1 * 50) / 100, // Reclamação: peso 1, severidade 50
  grandeCliente: (5 * 70) / 100, // Grandes Clientes: peso 5, severidade 70
  anexoIV: (2 * 60) / 100, // proposta: peso 2, severidade 60
  anexoIVForaPrazo: (2 * 100) / 100, // proposta: fora do prazo = severidade 100
};

export const ORIGENS_CADASTRO = [
  "ANEEL",
  "Ministério Público",
  "Prefeitura",
  "Ouvidoria",
  "PROCON",
  "Lideranças Comunitárias",
  "Imprensa",
  "Influenciadores",
  "Reclame Aqui",
  "Grandes Clientes",
] as const;
export type Origem = (typeof ORIGENS_CADASTRO)[number];

// Pesos alinhados ao Radar (dTipoFonte). Os que não existem lá estão marcados como proposta.
export const PESO_ORIGEM: Record<Origem, number> = {
  ANEEL: 6,
  "Ministério Público": 25,
  Prefeitura: 5, // proposta
  Ouvidoria: 3,
  PROCON: 4, // proposta
  "Lideranças Comunitárias": 3, // proposta
  Imprensa: 10, // = Notícia
  Influenciadores: 4, // proposta
  "Reclame Aqui": 4,
  "Grandes Clientes": 5,
};

export const CRITICIDADES = ["Baixa", "Média", "Alta", "Emergencial"] as const;
export type Criticidade = (typeof CRITICIDADES)[number];
export const SEVERIDADE: Record<Criticidade, number> = { Baixa: 40, Média: 60, Alta: 80, Emergencial: 100 };

export type DemandaMapa = { municipio: string; origem: Origem; criticidade: Criticidade };

// Demandas em aberto ilustrativas (dados simulados, ver Especificação Funcional MRE 360).
const BASE: [string, number, Origem[], Criticidade][] = [
  ["MARABA", 15, ["Prefeitura", "ANEEL", "Ouvidoria", "Imprensa", "Ministério Público"], "Alta"],
  ["PARAUAPEBAS", 10, ["PROCON", "Prefeitura", "Ouvidoria", "ANEEL"], "Média"],
  ["REDENCAO", 8, ["Ouvidoria", "Lideranças Comunitárias", "Prefeitura"], "Alta"],
  ["TUCURUI", 7, ["ANEEL", "Ouvidoria", "Influenciadores"], "Média"],
  ["CANAA DOS CARAJAS", 5, ["Ministério Público", "Prefeitura", "Ouvidoria"], "Alta"],
  ["XINGUARA", 2, ["Imprensa", "Ouvidoria"], "Média"],
  ["SAO FELIX DO XINGU", 1, ["ANEEL"], "Baixa"],
  ["RONDON DO PARA", 1, ["Prefeitura"], "Média"],
  ["JACUNDA", 1, ["PROCON"], "Baixa"],
];

export const DEMANDAS_ABERTAS_EXEMPLO: DemandaMapa[] = BASE.flatMap(([municipio, n, origens, criticidade]) =>
  Array.from({ length: n }, (_, i) => ({ municipio, origem: origens[i % origens.length], criticidade })),
);

export type Nivel = "Crítico" | "Atenção" | "Baixo Risco" | "Sem Evidências";

// Hex literal porque o Leaflet não lê var(); espelha --destructive, --warning-mark, --success e --neutral-mark.
export const COR_NIVEL: Record<Nivel, string> = {
  Crítico: "#c62828",
  Atenção: "#e59a12",
  "Baixo Risco": "#15803d",
  "Sem Evidências": "#a3adbb",
};

export type RiscoMunicipio = {
  municipio: Municipio;
  porFonte: Record<Fonte, number>;
  demandas: number;
  sinaisWeb: number;
  sinais: number;
  pontos: number;
  indice: number;
  nivel: Nivel;
  temMP: boolean;
};

const zero = (): Record<Fonte, number> => ({ mre: 0, reclamacoes: 0, grandesClientes: 0, anexoIV: 0, web: 0 });

export function calcularRisco(demandas: DemandaMapa[], fontes: Set<Fonte>, snowflake: SinaisSnowflake = SNOWFLAKE_EXEMPLO): RiscoMunicipio[] {
  const acc = new Map<string, { porFonte: Record<Fonte, number>; pontos: number; temMP: boolean }>();
  const get = (k: string) => {
    let v = acc.get(k);
    if (!v) acc.set(k, (v = { porFonte: zero(), pontos: 0, temMP: false }));
    return v;
  };
  if (fontes.has("mre")) {
    for (const d of demandas) {
      if (!MUNICIPIO_POR_CHAVE.has(d.municipio)) continue;
      const v = get(d.municipio);
      v.porFonte.mre += 1;
      v.pontos += (PESO_ORIGEM[d.origem] * SEVERIDADE[d.criticidade]) / 100;
      if (d.origem === "Ministério Público") v.temMP = true;
    }
  }
  for (const [k, c] of Object.entries(snowflake.municipios)) {
    if (!MUNICIPIO_POR_CHAVE.has(k)) continue;
    const v = get(k);
    if (fontes.has("reclamacoes")) {
      v.porFonte.reclamacoes += c.reclamacoes;
      v.pontos += c.reclamacoes * PONTO_SF.reclamacao;
    }
    if (fontes.has("grandesClientes")) {
      v.porFonte.grandesClientes += c.grandesClientes;
      v.pontos += c.grandesClientes * PONTO_SF.grandeCliente;
    }
    if (fontes.has("anexoIV")) {
      v.porFonte.anexoIV += c.anexoIV;
      v.pontos += (c.anexoIV - c.anexoIVForaPrazo) * PONTO_SF.anexoIV + c.anexoIVForaPrazo * PONTO_SF.anexoIVForaPrazo;
    }
  }
  if (fontes.has("web")) {
    for (const [k, s] of Object.entries(SINAIS_RADAR)) {
      if (!MUNICIPIO_POR_CHAVE.has(k)) continue;
      const v = get(k);
      v.porFonte.web += s.sinais;
      v.pontos += s.pontos;
    }
  }

  const linhas = [...acc.entries()]
    .filter(([, v]) => v.pontos > 0)
    .map(([k, v]) => {
      const m = MUNICIPIO_POR_CHAVE.get(k)!;
      return { m, v, por10k: (v.pontos / Math.max(m.pop, 1)) * 10000 };
    });
  const maxPontos = Math.max(1, ...linhas.map((l) => l.v.pontos));
  const maxPor10k = Math.max(0.0001, ...linhas.map((l) => l.por10k));

  return linhas
    .map(({ m, v, por10k }) => {
      const indice = Math.round(50 * (v.pontos / maxPontos) + 50 * (por10k / maxPor10k));
      const sinais = Object.values(v.porFonte).reduce((a, b) => a + b, 0);
      let nivel: Nivel = sinais > 0 ? "Baixo Risco" : "Sem Evidências";
      if (indice >= 70 && sinais >= 3) nivel = "Crítico";
      else if ((indice >= 40 && sinais >= 3) || v.temMP) nivel = "Atenção";
      return {
        municipio: m,
        porFonte: v.porFonte,
        demandas: v.porFonte.mre,
        sinaisWeb: v.porFonte.web,
        sinais,
        pontos: Math.round(v.pontos * 10) / 10,
        indice,
        nivel,
        temMP: v.temMP,
      };
    })
    .sort((a, b) => b.indice - a.indice);
}
