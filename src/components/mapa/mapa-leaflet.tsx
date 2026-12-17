"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, ZoomControl } from "react-leaflet";
import { latLngBounds } from "leaflet";
import "leaflet/dist/leaflet.css";
import { MUNICIPIOS, REGIONAL_NOME, type Municipio, type Nivel, type RiscoMunicipio } from "@/lib/radar";

// Enquadra a Regional Sul (com folga para mostrar Belém, Tocantins e Maranhão ao redor, como no BI).
const LIMITES = latLngBounds(MUNICIPIOS.map((m) => [m.lat, m.lng] as [number, number])).pad(0.15);

// Mapa base: imagem de satélite Esri World Imagery + camada de nomes (estados, cidades, rios).
// Tiles públicos, sem chave de API; exigem a atribuição abaixo.
const SATELITE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ROTULOS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const ATRIBUICAO = 'Imagens &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics';

// Cores das bolhas iguais às do BI (mais vivas para ler sobre o satélite). Hex porque o Leaflet não lê var().
const COR_BOLHA: Record<Nivel, string> = {
  Crítico: "#ef4444",
  Atenção: "#facc15",
  "Baixo Risco": "#34d399",
  "Sem Evidências": "#9ca3af",
};

// Tamanho = índice de risco (0–100), em pixels de tela: não cresce com o zoom nem com o volume de sinais.
const raio = (indice: number) => 7 + Math.sqrt(Math.max(indice, 0)) * 2.1; // 7px (0) a 28px (100)

/** Garante o enquadramento depois que o contêiner ganha tamanho (o mapa nasce dentro de um import dinâmico). */
function Enquadrar() {
  const map = useMap();
  useEffect(() => {
    const ajustar = () => {
      map.invalidateSize();
      map.fitBounds(LIMITES);
    };
    ajustar();
    const obs = new ResizeObserver(() => map.invalidateSize());
    obs.observe(map.getContainer());
    return () => obs.disconnect();
  }, [map]);
  return null;
}

function Foco({ municipio }: { municipio?: Municipio }) {
  const map = useMap();
  useEffect(() => {
    if (municipio) map.flyTo([municipio.lat, municipio.lng], 8, { duration: 0.8 });
  }, [map, municipio]);
  return null;
}

function Legenda() {
  const itens: Nivel[] = ["Crítico", "Atenção", "Baixo Risco", "Sem Evidências"];
  return (
    <div className="pointer-events-none absolute bottom-6 left-2 z-[500] rounded-md bg-navy-900/85 px-2.5 py-1.5 text-caption text-white shadow-md">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-semibold">
        {itens.map((n) => (
          <span key={n} className="flex items-center gap-1" style={{ color: COR_BOLHA[n] }}>
            <span className="size-2 rounded-full" style={{ backgroundColor: COR_BOLHA[n] }} />
            {n}
          </span>
        ))}
      </div>
      <div className="mt-0.5 text-white/80">Crítico ≥ 70 · Atenção ≥ 40 (mín. 3 sinais) ou MP no período</div>
    </div>
  );
}

export default function MapaCalor({
  riscos,
  mostrarSemEvidencias = true,
  selecionado,
  onSelecionar,
}: {
  riscos: RiscoMunicipio[];
  mostrarSemEvidencias?: boolean;
  selecionado?: Municipio;
  onSelecionar?: (m: Municipio) => void;
}) {
  const comSinal = new Set(riscos.map((r) => r.municipio.chave));
  const semEvidencias = mostrarSemEvidencias ? MUNICIPIOS.filter((m) => !comSinal.has(m.chave)) : [];
  // Maiores por baixo, para as bolhas pequenas continuarem clicáveis.
  const ordenados = [...riscos].sort((a, b) => b.indice - a.indice);

  return (
    <div className="relative h-full w-full bg-navy-900">
      <MapContainer bounds={LIMITES} minZoom={5} maxZoom={13} scrollWheelZoom zoomControl={false} className="mapa-bi h-full w-full bg-navy-900" attributionControl>
        <ZoomControl position="topright" />
        <TileLayer url={SATELITE} attribution={ATRIBUICAO} maxNativeZoom={17} />
        <TileLayer url={ROTULOS} maxNativeZoom={13} opacity={0.9} />
        <Enquadrar />

        {semEvidencias.map((m) => (
          <CircleMarker
            key={m.chave}
            center={[m.lat, m.lng]}
            radius={5}
            pathOptions={{ color: COR_BOLHA["Sem Evidências"], weight: 1, fillColor: COR_BOLHA["Sem Evidências"], fillOpacity: 0.45 }}
            eventHandlers={{ click: () => onSelecionar?.(m) }}
          >
            <Tooltip direction="top" className="mre-tooltip">
              <strong>{m.nome}</strong> · Sem Evidências
            </Tooltip>
          </CircleMarker>
        ))}

        {ordenados.map((r) => {
          const ativo = selecionado?.chave === r.municipio.chave;
          const cor = COR_BOLHA[r.nivel];
          return (
            <CircleMarker
              key={r.municipio.chave}
              center={[r.municipio.lat, r.municipio.lng]}
              radius={raio(r.indice)}
              pathOptions={{
                color: ativo ? "#ffffff" : cor,
                weight: ativo ? 3 : 1.5,
                opacity: 0.95,
                fillColor: cor,
                fillOpacity: 0.55,
              }}
              eventHandlers={{ click: () => onSelecionar?.(r.municipio) }}
            >
              <Tooltip direction="top" className="mre-tooltip">
                <strong>{r.municipio.nome}</strong> · {r.nivel}
                <br />
                Índice {r.indice} · {r.sinais.toLocaleString("pt-BR")} sinais
              </Tooltip>
            </CircleMarker>
          );
        })}
        <Foco municipio={selecionado} />
      </MapContainer>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] bg-gradient-to-b from-navy-900/90 to-navy-900/0 px-3 pb-6 pt-2 text-white">
        <div className="text-title font-semibold">Mapa de Sinais por Município · Regional {REGIONAL_NOME} (PA)</div>
        <div className="text-caption text-white/80">Cor = nível do sinal · Tamanho = índice de risco</div>
      </div>
      <Legenda />
    </div>
  );
}
