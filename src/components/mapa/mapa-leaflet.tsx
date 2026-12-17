"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Tooltip, useMap } from "react-leaflet";
import type { Layer } from "leaflet";
import { HeatLayer } from "leaflet.heat";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import { COR_NIVEL, MUNICIPIOS, type Municipio, type RiscoMunicipio } from "@/lib/radar";

// Enquadra a Regional Sul
const LIMITES: [[number, number], [number, number]] = [
  [Math.min(...MUNICIPIOS.map((m) => m.lat)) - 0.3, Math.min(...MUNICIPIOS.map((m) => m.lng)) - 0.3],
  [Math.max(...MUNICIPIOS.map((m) => m.lat)) + 0.3, Math.max(...MUNICIPIOS.map((m) => m.lng)) + 0.3],
];

// Mapa base: OpenFreeMap (estilo Positron, claro e neutro). Gratuito, sem chave e sem
// limite de acessos, com uso comercial permitido; exige a atribuição abaixo.
// Substitui os tiles CARTO, que passaram a exigir chave de API (marca d'água).
const ESTILO_BASE = "https://tiles.openfreemap.org/styles/positron";
const ATRIBUICAO_BASE =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">&copy; OpenMapTiles</a> ' +
  'Dados do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

function CamadaBase() {
  const map = useMap();
  useEffect(() => {
    const camada = maplibreGL({
      style: ESTILO_BASE,
      attributionControl: { customAttribution: ATRIBUICAO_BASE },
    });
    camada.addTo(map);
    return () => {
      camada.remove();
    };
  }, [map]);
  return null;
}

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
      <CamadaBase />
      <CamadaCalor riscos={riscos} />
      {riscos.map((r) => {
        const ativo = selecionado?.chave === r.municipio.chave;
        return (
          <CircleMarker
            key={r.municipio.chave}
            center={[r.municipio.lat, r.municipio.lng]}
            radius={ativo ? 10 : 4 + Math.sqrt(r.sinais) * 1.6}
            pathOptions={{
              color: ativo ? "#002060" : "#ffffff", // Leaflet não lê var(): espelha --brand-navy-900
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
