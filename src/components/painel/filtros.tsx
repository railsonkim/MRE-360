"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, MapPin, Settings2 } from "lucide-react";

function Seletor({
  icone,
  rotulo,
  opcoes,
}: {
  icone: React.ReactNode;
  rotulo: string;
  opcoes: string[];
}) {
  const [valor, setValor] = useState(opcoes[0]);
  return (
    <label className="relative flex min-w-40 items-center gap-2 rounded-lg border bg-card px-3 py-1.5 shadow-sm">
      <span className="text-eq-navy-800">{icone}</span>
      <span className="flex flex-col leading-tight">
        <span className="text-[10px] text-muted-foreground">{rotulo}</span>
        <select
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          className="appearance-none bg-transparent pr-6 text-sm font-semibold outline-none"
        >
          {opcoes.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </span>
      <ChevronDown className="pointer-events-none absolute right-2 size-4 text-muted-foreground" />
    </label>
  );
}

export function Filtros() {
  return (
    <div className="flex flex-wrap gap-2">
      <Seletor
        icone={<CalendarDays className="size-5" />}
        rotulo="Período"
        opcoes={["01/12/2026 – 31/12/2026", "01/11/2026 – 30/11/2026", "01/10/2026 – 31/10/2026"]}
      />
      <Seletor icone={<MapPin className="size-5" />} rotulo="Regional" opcoes={["Sul", "Norte", "Nordeste", "Centro"]} />
      <Seletor
        icone={<Settings2 className="size-5" />}
        rotulo="Município"
        opcoes={["Todos", "Marabá", "Parauapebas", "Redenção", "Tucuruí", "Canaã dos Carajás"]}
      />
    </div>
  );
}
