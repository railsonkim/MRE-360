// Formato dos JSON gerados por scripts/exportar_snowflake.py (src/data/*.json e abas da Planilha Google privada).

export type ContagemSnowflake = { reclamacoes: number; grandesClientes: number; anexoIV: number; anexoIVForaPrazo: number };

/** sinais-snowflake.json: mapa de calor, contagens por município. */
export type SinaisSnowflake = {
  geradoEm: string | null;
  dias: number;
  regional?: string;
  municipios: Record<string, ContagemSnowflake>;
};

/** anexo-iv.json: serviços fechados, mês × município × serviço. */
export type LinhaFechados = { mes: string; municipio: string; servico: string; total: number; foraPrazo: number };
export type DadosFechados = { geradoEm: string | null; exemplo: boolean; dias: number; linhas: LinhaFechados[] };

/** anexo-iv-backlog.json: serviços pendentes, uma linha por nota (sem dados do cliente). */
export type LinhaBacklog = {
  nota: string;
  municipio: string;
  servico: string;
  grupo: string;
  statusCcs: string;
  obra: boolean;
  gerencia: string;
  manutencao: boolean;
  medida: string | null;
  carteira: string | null;
  giro: string | null;
  abertura: string | null;
  prazo: string | null;
  diasAtraso: number;
  foraPrazo: boolean;
  valorMulta: number;
};
export type DadosBacklog = { geradoEm: string | null; dataBase: string; exemplo: boolean; regional?: string; linhas: LinhaBacklog[] };
