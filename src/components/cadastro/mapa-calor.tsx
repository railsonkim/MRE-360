"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Layer } from "leaflet";
import { HeatLayer } from "leaflet.heat";
import "leaflet/dist/leaflet.css";
import { COR_NIVEL, type Municipio, type RiscoMunicipio } from "@/lib/radar";

const CENTRO_PA: [number, number] = [-4.2, -52.3];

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
      gradient: { 0.2: "#8cc63f", 0.45: "#f2b417", 0.7: "#ef7d22", 1: "#d6322b" },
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
    <MapContainer center={CENTRO_PA} zoom={5} scrollWheelZoom className="h-full w-full rounded-lg" attributionControl>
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
              color: ativo ? "#062a5f" : "#ffffff",
              weight: ativo ? 3 : 1,
              fillColor: COR_NIVEL[r.nivel],
              fillOpacity: 0.95,
            }}
            eventHandlers={{ click: () => onSelecionar?.(r.municipio) }}
          >
            <Tooltip direction="top">
              <strong>{r.municipio.nome}</strong> · {r.nivel}
              <br />
              {r.demandas} demandas · {r.sinaisWeb} sinais web · índice {r.indice}
            </Tooltip>
          </CircleMarker>
        );
      })}
      <Foco municipio={selecionado} />
    </MapContainer>
  );
}
