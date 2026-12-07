// Índice de risco por município, no mesmo modelo do Radar Equatorial (Mapa de Calor):
//   pontos = Σ peso da fonte × severidade/100
//   índice (0–100) = 50% volume (pontos ÷ maior município) + 50% intensidade (pontos por 10 mil hab. ÷ maior)
//   Crítico: índice ≥ 70 e ≥ 3 sinais · Atenção: índice ≥ 40 e ≥ 3 sinais, ou qualquer sinal do MP
import municipiosJson from "@/data/municipios-pa.json";
import sinaisRadarJson from "@/data/sinais-radar.json";

export type Municipio = {
  ibge: string;
  nome: string;
  chave: string;
  regional: string;
  lat: number;
  lng: number;
  pop: number;
};

export const MUNICIPIOS = (municipiosJson as Municipio[]).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
export const MUNICIPIO_POR_CHAVE = new Map(MUNICIPIOS.map((m) => [m.chave, m]));

const SINAIS_RADAR = sinaisRadarJson as Record<string, { sinais: number; pontos: number }>;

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
  ["BELEM", 2, ["Imprensa", "Ouvidoria"], "Média"],
  ["SANTAREM", 1, ["ANEEL"], "Baixa"],
  ["ALTAMIRA", 1, ["Prefeitura"], "Média"],
  ["CASTANHAL", 1, ["PROCON"], "Baixa"],
];

export const DEMANDAS_ABERTAS_EXEMPLO: DemandaMapa[] = BASE.flatMap(([municipio, n, origens, criticidade]) =>
  Array.from({ length: n }, (_, i) => ({ municipio, origem: origens[i % origens.length], criticidade })),
);

export type Nivel = "Crítico" | "Atenção" | "Baixo Risco" | "Sem Evidências";

export const COR_NIVEL: Record<Nivel, string> = {
  Crítico: "#d6322b",
  Atenção: "#f2b417",
  "Baixo Risco": "#2e9e44",
  "Sem Evidências": "#9aa5b4",
};

export type RiscoMunicipio = {
  municipio: Municipio;
  demandas: number;
  sinaisWeb: number;
  sinais: number;
  pontos: number;
  indice: number;
  nivel: Nivel;
  temMP: boolean;
};

export function calcularRisco(demandas: DemandaMapa[], incluirRadarWeb: boolean): RiscoMunicipio[] {
  const acc = new Map<string, { demandas: number; sinaisWeb: number; pontos: number; temMP: boolean }>();
  const get = (k: string) => {
    let v = acc.get(k);
    if (!v) acc.set(k, (v = { demandas: 0, sinaisWeb: 0, pontos: 0, temMP: false }));
    return v;
  };
  for (const d of demandas) {
    if (!MUNICIPIO_POR_CHAVE.has(d.municipio)) continue;
    const v = get(d.municipio);
    v.demandas += 1;
    v.pontos += (PESO_ORIGEM[d.origem] * SEVERIDADE[d.criticidade]) / 100;
    if (d.origem === "Ministério Público") v.temMP = true;
  }
  if (incluirRadarWeb) {
    for (const [k, s] of Object.entries(SINAIS_RADAR)) {
      if (!MUNICIPIO_POR_CHAVE.has(k)) continue;
      const v = get(k);
      v.sinaisWeb += s.sinais;
      v.pontos += s.pontos;
    }
  }

  const linhas = [...acc.entries()].map(([k, v]) => {
    const m = MUNICIPIO_POR_CHAVE.get(k)!;
    return { m, v, por10k: (v.pontos / Math.max(m.pop, 1)) * 10000 };
  });
  const maxPontos = Math.max(1, ...linhas.map((l) => l.v.pontos));
  const maxPor10k = Math.max(0.0001, ...linhas.map((l) => l.por10k));

  return linhas
    .map(({ m, v, por10k }) => {
      const indice = Math.round(50 * (v.pontos / maxPontos) + 50 * (por10k / maxPor10k));
      const sinais = v.demandas + v.sinaisWeb;
      let nivel: Nivel = sinais > 0 ? "Baixo Risco" : "Sem Evidências";
      if (indice >= 70 && sinais >= 3) nivel = "Crítico";
      else if ((indice >= 40 && sinais >= 3) || v.temMP) nivel = "Atenção";
      return {
        municipio: m,
        demandas: v.demandas,
        sinaisWeb: v.sinaisWeb,
        sinais,
        pontos: Math.round(v.pontos * 10) / 10,
        indice,
        nivel,
        temMP: v.temMP,
      };
    })
    .sort((a, b) => b.indice - a.indice);
}
