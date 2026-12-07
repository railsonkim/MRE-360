// Dados ilustrativos (simulados) — não conectados à operação.
// Fonte: Especificação Funcional MRE 360, Fluxo de Governança e Painel Executivo.

export type Nivel = "N1" | "N2" | "N3" | "N4" | "N5" | "N6";

export const NIVEIS: {
  id: Nivel;
  titulo: string;
  papel: string;
  meta: number;
  gatilho: number;
  cor: string;
}[] = [
  { id: "N1", titulo: "ADM / Analista", papel: "Resolver e tratar", meta: 70, gatilho: 0, cor: "#1f8a3b" },
  { id: "N2", titulo: "Líder", papel: "Eliminar impedimentos", meta: 15, gatilho: 30, cor: "#5aae32" },
  { id: "N3", titulo: "Executivo", papel: "Mobilizar áreas", meta: 8, gatilho: 50, cor: "#a8c93a" },
  { id: "N4", titulo: "Gerente", papel: "Resolver conflitos", meta: 4, gatilho: 65, cor: "#f2b417" },
  { id: "N5", titulo: "Superintendente", papel: "Deliberar e priorizar", meta: 2, gatilho: 80, cor: "#ef7d22" },
  { id: "N6", titulo: "Estrutura Tática", papel: "Solução estrutural", meta: 1, gatilho: 90, cor: "#d6322b" },
];

export const KPIS = {
  recebidas: 500,
  resolvidas: 450,
  emTratamento: 41,
  vencidas: 9,
  proximasDoPrazo: 12,
  resolutividadeAteN3: 93.1,
};

export const ORIGENS: { nome: string; total: number }[] = [
  { nome: "Prefeituras", total: 145 },
  { nome: "ANEEL", total: 97 },
  { nome: "Ministério Público", total: 62 },
  { nome: "Ouvidoria", total: 57 },
  { nome: "PROCON", total: 46 },
  { nome: "Lideranças Comunitárias", total: 38 },
  { nome: "Imprensa", total: 32 },
  { nome: "Influenciadores", total: 23 },
];

export const MUNICIPIOS_ABERTOS: { nome: string; total: number }[] = [
  { nome: "Marabá", total: 15 },
  { nome: "Parauapebas", total: 10 },
  { nome: "Redenção", total: 8 },
  { nome: "Tucuruí", total: 7 },
  { nome: "Canaã dos Carajás", total: 5 },
  { nome: "Demais municípios", total: 5 },
];

export type Status = "Em tratamento" | "Vencida" | "Resolvida";

export type Demanda = {
  protocolo: string;
  origem: string;
  municipio: string;
  assunto: string;
  nivel: Nivel;
  prazo: string;
  consumo: number;
  status: Status;
  responsavel: string;
};

export const DEMANDAS: Demanda[] = [
  { protocolo: "MRE-1248", origem: "Prefeitura", municipio: "Marabá", assunto: "Reforço de rede – Bairro Amapá", nivel: "N3", prazo: "20/12/2026", consumo: 65, status: "Em tratamento", responsavel: "Camila Souza" },
  { protocolo: "MRE-1247", origem: "MPPA", municipio: "Canaã dos Carajás", assunto: "Qualidade do fornecimento", nivel: "N4", prazo: "18/12/2026", consumo: 78, status: "Em tratamento", responsavel: "Rodrigo Alves" },
  { protocolo: "MRE-1246", origem: "ANEEL", municipio: "Tucuruí", assunto: "Interrupções recorrentes", nivel: "N2", prazo: "12/12/2026", consumo: 42, status: "Em tratamento", responsavel: "Juliana Lima" },
  { protocolo: "MRE-1245", origem: "PROCON", municipio: "Parauapebas", assunto: "Faturamento – divergência", nivel: "N1", prazo: "09/12/2026", consumo: 18, status: "Em tratamento", responsavel: "Marcos Dias" },
  { protocolo: "MRE-1244", origem: "Ouvidoria", municipio: "Redenção", assunto: "Ligação nova – prazo", nivel: "N5", prazo: "15/12/2026", consumo: 86, status: "Em tratamento", responsavel: "Renato Silva" },
  { protocolo: "MRE-1243", origem: "Prefeitura", municipio: "Parauapebas", assunto: "Iluminação pública – poda", nivel: "N6", prazo: "05/12/2026", consumo: 100, status: "Vencida", responsavel: "Ana Paula Rocha" },
  { protocolo: "MRE-1242", origem: "Imprensa", municipio: "Marabá", assunto: "Matéria sobre falta de energia", nivel: "N3", prazo: "10/12/2026", consumo: 55, status: "Em tratamento", responsavel: "Camila Souza" },
  { protocolo: "MRE-1241", origem: "Lideranças Comunitárias", municipio: "Redenção", assunto: "Extensão de rede rural", nivel: "N2", prazo: "22/12/2026", consumo: 33, status: "Em tratamento", responsavel: "Felipe Moraes" },
  { protocolo: "MRE-1240", origem: "ANEEL", municipio: "Marabá", assunto: "Ressarcimento de danos", nivel: "N1", prazo: "04/12/2026", consumo: 100, status: "Resolvida", responsavel: "Juliana Lima" },
  { protocolo: "MRE-1239", origem: "Influenciadores", municipio: "Tucuruí", assunto: "Oscilação de tensão – vídeo", nivel: "N2", prazo: "30/11/2026", consumo: 100, status: "Resolvida", responsavel: "Marcos Dias" },
];

export const FUNCIONALIDADES = [
  { titulo: "Registro centralizado", texto: "Cadastro de demandas de todos os canais (ANEEL, MP, Prefeituras, etc.)." },
  { titulo: "Gestão por níveis (N1 a N6)", texto: "Controle de responsabilidade, prazos e autonomia." },
  { titulo: "Escalonamento automático", texto: "Avança o nível conforme prazo, criticidade ou impedimento." },
  { titulo: "Alertas e cobranças", texto: "Notificações por e-mail e Teams, com ações e prazos." },
  { titulo: "Evidências e histórico", texto: "Anexos, ações realizadas, responsáveis e rastreabilidade completa." },
  { titulo: "Dashboard e indicadores", texto: "Resolutividade, prazos, gargalos, origem e performance da equipe." },
  { titulo: "Relatórios executivos", texto: "Visão gerencial e estratégica por período, regional e município." },
  { titulo: "Acesso por perfil", texto: "Visões personalizadas (analista, líder, executivo, gerente, superintendente e estrutura tática)." },
];

export const METAS = [
  { valor: "≥ 70%", rotulo: "resolução no N1" },
  { valor: "≥ 85%", rotulo: "até o Líder" },
  { valor: "≥ 93%", rotulo: "até o Executivo" },
  { valor: "100%", rotulo: "cumprimento de prazos" },
  { valor: "≤ 5%", rotulo: "reincidência" },
];
