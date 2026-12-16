"use client";

import { ExtrairBase } from "@/components/extrair-base";
import { base } from "@/lib/exportar";
import { DEMANDAS, KPIS, METAS, MUNICIPIOS_ABERTOS, NIVEIS, ORIGENS, SEMANAS } from "@/lib/data";

/** Bases do painel gerencial (Regional Sul): uma por bloco do relatório. */
export function ExtrairPainel() {
  return (
    <ExtrairBase
      bases={() => [
        base("Fila de demandas", "painel-demandas", DEMANDAS, [
          { titulo: "Protocolo", valor: (d) => d.protocolo },
          { titulo: "Assunto", valor: (d) => d.assunto },
          { titulo: "Origem", valor: (d) => d.origem },
          { titulo: "Município", valor: (d) => d.municipio },
          { titulo: "Nível atual", valor: (d) => d.nivel },
          { titulo: "Prazo consumido (%)", valor: (d) => d.consumo },
          { titulo: "Vencimento", valor: (d) => d.prazo },
          { titulo: "Status", valor: (d) => d.status },
          { titulo: "Responsável", valor: (d) => d.responsavel },
        ]),
        base("Indicadores", "painel-indicadores", Object.entries(KPIS), [
          { titulo: "Indicador", valor: ([k]) => ROTULO_KPI[k as keyof typeof KPIS] },
          { titulo: "Valor", valor: ([, v]) => v },
        ]),
        base("Resolução por nível", "painel-niveis", NIVEIS, [
          { titulo: "Nível", valor: (n) => n.id },
          { titulo: "Título", valor: (n) => n.titulo },
          { titulo: "Papel", valor: (n) => n.papel },
          { titulo: "Meta de resolução (%)", valor: (n) => n.meta },
          { titulo: "Gatilho de escalonamento (%)", valor: (n) => n.gatilho },
        ]),
        base("Recebidas × resolvidas (semanal)", "painel-semanas", SEMANAS, [
          { titulo: "Semana", valor: (s) => s.semana },
          { titulo: "Recebidas", valor: (s) => s.recebidas },
          { titulo: "Resolvidas", valor: (s) => s.resolvidas },
        ]),
        base("Demandas por origem", "painel-origens", ORIGENS, [
          { titulo: "Origem", valor: (o) => o.nome },
          { titulo: "Total", valor: (o) => o.total },
        ]),
        base("Em aberto por município", "painel-municipios", MUNICIPIOS_ABERTOS, [
          { titulo: "Município", valor: (m) => m.nome },
          { titulo: "Em aberto", valor: (m) => m.total },
        ]),
        base("Metas do modelo MRE", "painel-metas", METAS, [
          { titulo: "Indicador", valor: (m) => m.indicador },
          { titulo: "Realizado (%)", valor: (m) => m.realizado },
          { titulo: "Meta (%)", valor: (m) => m.meta },
          { titulo: "Tipo de meta", valor: (m) => (m.sentido === "min" ? "Mínimo (≥)" : "Teto (≤)") },
        ]),
      ]}
    />
  );
}

const ROTULO_KPI: Record<keyof typeof KPIS, string> = {
  recebidas: "Recebidas",
  resolvidas: "Resolvidas",
  emTratamento: "Em tratamento",
  vencidas: "Vencidas",
  proximasDoPrazo: "Próximas do prazo",
  resolutividadeAteN3: "Resolutividade até N3 (%)",
};
