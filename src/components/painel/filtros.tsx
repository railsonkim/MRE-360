"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { MUNICIPIOS, REGIONAL_NOME } from "@/lib/radar";

const OPCOES = {
  periodo: ["Dezembro de 2026", "Novembro de 2026", "Outubro de 2026", "Últimos 90 dias"],
  municipio: ["Todos os municípios", ...MUNICIPIOS.map((m) => m.nome)],
};

export function Filtros() {
  const [v, setV] = useState({ periodo: OPCOES.periodo[0], municipio: OPCOES.municipio[0] });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME}</Badge>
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
