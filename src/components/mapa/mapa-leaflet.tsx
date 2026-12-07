"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Layer } from "leaflet";
import { HeatLayer } from "leaflet.heat";
import "leaflet/dist/leaflet.css";
import { COR_NIVEL, MUNICIPIOS, type Municipio, type RiscoMunicipio } from "@/lib/radar";

// Enquadra a Regional Sul
const LIMITES: [[number, number], [number, number]] = [
  [Math.min(...MUNICIPIOS.map((m) => m.lat)) - 0.3, Math.min(...MUNICIPIOS.map((m) => m.lng)) - 0.3],
  [Math.max(...MUNICIPIOS.map((m) => m.lat)) + 0.3, Math.max(...MUNICIPIOS.map((m) => m.lng)) + 0.3],
];

function CamadaCalor({ riscos }: { riscos: RiscoMunicipio[] }) {
  const map = useMap();
  useEffect(() => {
    const pontos = riscos
      .filter((r) => r.indice > 0)
      .map((r) => [r.municipio.lat, r.municipio.lng, r.indice / 100] as [number, number, number]);
    const camada = new HeatLayer(pontos, {
      radius: 45,
      blur: 28,
      minOpacity: 0.35,
      max: 0.7,
      gradient: { 0.25: "#fde7a8", 0.5: "#f5b23d", 0.75: "#e0661b", 1: "#b3261e" },
    }) as unknown as Layer; // tipos do plugin miram o Leaflet 2; em runtime é um L.Layer
    camada.addTo(map);
    return () => {
      camada.remove();
    };
  }, [map, riscos]);
  return null;
}

function Foco({ municipio }: { municipio?: Municipio }) {
  const map = useMap();
  useEffect(() => {
    if (municipio) map.flyTo([municipio.lat, municipio.lng], 8, { duration: 0.8 });
  }, [map, municipio]);
  return null;
}

export default function MapaCalor({
  riscos,
  selecionado,
  onSelecionar,
}: {
  riscos: RiscoMunicipio[];
  selecionado?: Municipio;
  onSelecionar?: (m: Municipio) => void;
}) {
  return (
    <MapContainer bounds={LIMITES} scrollWheelZoom className="h-full w-full" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      />
      <CamadaCalor riscos={riscos} />
      {riscos.map((r) => {
        const ativo = selecionado?.chave === r.municipio.chave;
        return (
          <CircleMarker
            key={r.municipio.chave}
            center={[r.municipio.lat, r.municipio.lng]}
            radius={ativo ? 10 : 4 + Math.sqrt(r.sinais) * 1.6}
            pathOptions={{
              color: ativo ? "#0a2a5c" : "#ffffff",
              weight: ativo ? 3 : 1.5,
              fillColor: COR_NIVEL[r.nivel],
              fillOpacity: 0.95,
            }}
            eventHandlers={{ click: () => onSelecionar?.(r.municipio) }}
          >
            <Tooltip direction="top" className="mre-tooltip">
              <strong>{r.municipio.nome}</strong> · {r.nivel}
              <br />
              {r.sinais} sinais · índice {r.indice}
            </Tooltip>
          </CircleMarker>
        );
      })}
      <Foco municipio={selecionado} />
    </MapContainer>
  );
}
