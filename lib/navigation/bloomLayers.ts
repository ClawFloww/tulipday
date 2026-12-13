// Kaartlagen voor bloeiende velden tijdens het navigeren: zachte gloed, grond,
// gekleurde bedden en losse tulpen. Hoe duidelijk een veld is staat per veld in
// de feature-state `k` (0–1), zodat de data niet elk frame opnieuw hoeft.

import type maplibregl from "maplibre-gl";
import { FLOWER_COLORS, flowerIconId, MAP_PRIMARY } from "@/lib/mapIcons";
import type { BloomField } from "./bloomFields";

const GROUND_SRC = "nav-bloom-ground";
const BEDS_SRC   = "nav-bloom-beds";
const TULIPS_SRC = "nav-bloom-tulips";
const SOURCES    = [GROUND_SRC, BEDS_SRC, TULIPS_SRC];
const GROUND     = "#BFD9AE";

const K: maplibregl.ExpressionSpecification = ["coalesce", ["feature-state", "k"], 0];

/** Voegt de lagen toe onder `beforeId`, zodat route en stops altijd bovenop liggen. */
export function addBloomLayers(map: maplibregl.Map, beforeId: string) {
  for (const id of SOURCES) map.addSource(id, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: `${GROUND_SRC}-glow`, type: "line", source: GROUND_SRC,
    paint: { "line-color": MAP_PRIMARY, "line-width": 22, "line-blur": 20, "line-opacity": ["*", 0.3, K] },
  }, beforeId);
  map.addLayer({
    id: GROUND_SRC, type: "fill", source: GROUND_SRC,
    paint: { "fill-color": GROUND, "fill-opacity": ["*", 0.9, K] },
  }, beforeId);
  map.addLayer({
    id: BEDS_SRC, type: "fill", source: BEDS_SRC,
    paint: { "fill-color": ["get", "color"], "fill-opacity": ["*", ["get", "opacity"], K] },
  }, beforeId);
  map.addLayer({
    id: TULIPS_SRC, type: "symbol", source: TULIPS_SRC, minzoom: 14,
    layout: {
      "icon-image": ["get", "icon"],
      "icon-size": ["interpolate", ["exponential", 2], ["zoom"], 
        15, ["*", 0.2, ["get", "scale"]], 17, ["*", 0.65, ["get", "scale"]], 18, ["*", 1, ["get", "scale"]]],
      "icon-anchor": "bottom",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "symbol-z-order": "viewport-y",
    },
    paint: {
      // Elke tulp heeft een eigen drempel: het veld loopt vol als je dichterbij komt
      "icon-opacity": ["max", 0, ["min", 1, ["*", 6, ["-", ["*", ["-", K, 0.2], 1.25, ["get", "density"]], ["*", 0.8, ["get", "rank"]]]]]],
    },
  }, beforeId);
}

/** Zet de velden op de kaart; alle onderdelen van een veld delen zijn index als id. */
export function setBloomFields(map: maplibregl.Map, fields: BloomField[]) {
  const set = (source: string, features: GeoJSON.Feature[]) => {
    map.removeFeatureState({ source });
    (map.getSource(source) as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features });
  };
  if (!map.getSource(GROUND_SRC)) return;
  set(GROUND_SRC, fields.map((f, id) => ({
    type: "Feature", id, properties: {}, geometry: { type: "Polygon", coordinates: [f.ground] },
  })));
  set(BEDS_SRC, fields.flatMap((f, id) => f.beds.map((b): GeoJSON.Feature => ({
    type: "Feature", id, properties: { color: FLOWER_COLORS[b.color], opacity: 0.35 + 0.5 * f.density },
    geometry: { type: "Polygon", coordinates: [b.ring] },
  }))));
  set(TULIPS_SRC, fields.flatMap((f, id) => f.tulips.map((p): GeoJSON.Feature => ({
    type: "Feature", id, properties: { icon: flowerIconId(p.color), rank: p.rank, density: f.density, scale: f.scale },
    geometry: { type: "Point", coordinates: p.point },
  }))));
}

export function setBloomStrength(map: maplibregl.Map, index: number, k: number) {
  if (!map.getSource(GROUND_SRC)) return;
  for (const source of SOURCES) map.setFeatureState({ source, id: index }, { k });
}
