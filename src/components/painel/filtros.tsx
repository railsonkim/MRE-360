"use client";

import { useState } from "react";
import { Select } from "@/components/ui/input";

const OPCOES = {
  periodo: ["Dezembro de 2026", "Novembro de 2026", "Outubro de 2026", "Últimos 90 dias"],
  regional: ["Todas as regionais", "Sul", "Norte", "Nordeste", "Centro", "Oeste"],
  municipio: ["Todos os municípios", "Marabá", "Parauapebas", "Redenção", "Tucuruí", "Canaã dos Carajás"],
};

export function Filtros() {
  const [v, setV] = useState({ periodo: OPCOES.periodo[0], regional: OPCOES.regional[0], municipio: OPCOES.municipio[0] });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(OPCOES) as (keyof typeof OPCOES)[]).map((k) => (
        <Select
          key={k}
          aria-label={k}
          value={v[k]}
          onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))}
          className="w-48"
        >
          {OPCOES[k].map((o) => (
            <option key={o}>{o}</option>
          ))}
        </Select>
      ))}
    </div>
  );
}
