"use client";

// Kaart bij de dagroute: de gekozen variant in merkrood met genummerde stops,
// de andere varianten gedimd. Tik op een gedimde lijn om die variant te kiezen.
// De planner kent geen echte weggeometrie: lijnen lopen recht van stop naar stop,
// net als de route die de navigatie meekrijgt.

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { addMapIcons, MAP_PRIMARY } from "@/lib/mapIcons";
import { addRouteLayers, boundsOf, routeLayerIds, setRouteLines } from "@/lib/mapLayers";
import { MAP_FONT_BOLD, MAP_STYLE, tintMap } from "@/lib/mapStyle";
import type { RouteLine } from "@/lib/mapLayers";

const SOURCE = "plan";
const STOPS  = "plan-stops";

type Props = {
  /** Alle varianten; precies één met selected: true. [lng, lat]. */
  lines:    RouteLine[];
  /** Stops van de gekozen variant, in volgorde. */
  stops:    { lat: number; lng: number }[];
  onSelectLine: (id: string) => void;
};

function stopsData(stops: Props["stops"]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: stops.map((s, i) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      properties: { n: String(i + 1) },
    })),
  };
}

// Zet lijnen en stops op de kaart en zoom op de gekozen variant
function draw(map: maplibregl.Map, lines: RouteLine[], stops: Props["stops"], animate: boolean) {
  setRouteLines(map, SOURCE, lines);
  (map.getSource(STOPS) as maplibregl.GeoJSONSource | undefined)?.setData(stopsData(stops));
  const bounds = boundsOf(stops.map((p) => [p.lng, p.lat]));
  if (bounds) map.fitBounds(bounds, { padding: 40, maxZoom: 14, duration: animate ? 500 : 0 });
}

export default function PlanMap({ lines, stops, onSelectLine }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<maplibregl.Map | null>(null);
  const readyRef     = useRef(false);
  const latest       = useRef({ lines, stops, onSelectLine });
  useEffect(() => { latest.current = { lines, stops, onSelectLine }; });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Eigen element per kaart, zodat een uitgesteld opruimen een nieuwe kaart
    // in dezelfde container niet raakt
    const mapEl = document.createElement("div");
    mapEl.style.cssText = "width:100%;height:100%";
    containerRef.current.appendChild(mapEl);

    const first = latest.current.stops[0];
    const map = new maplibregl.Map({
      container: mapEl,
      style:     MAP_STYLE,
      center:    first ? [first.lng, first.lat] : [4.558, 52.258],
      zoom:      12,
      attributionControl: false,
    });
    tintMap(map);
    // Ingeklapt (i-knop); de bronvermelding blijft één tik weg
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      addRouteLayers(map, SOURCE);

      map.addSource(STOPS, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: `${STOPS}-circle`, type: "circle", source: STOPS,
        paint: {
          "circle-radius": 11,
          "circle-color": MAP_PRIMARY,
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2.5,
        },
      });
      map.addLayer({
        id: `${STOPS}-label`, type: "symbol", source: STOPS,
        layout: {
          "text-field": ["get", "n"],
          "text-font": MAP_FONT_BOLD,
          "text-size": 11,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: { "text-color": "#FFFFFF" },
      });

      addMapIcons(map).catch((err) => console.error("Kaarticonen laden mislukt", err));

      // Tik op een (gedimde) lijn: kies die variant
      const hit = routeLayerIds(SOURCE).hit;
      map.on("click", hit, (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === "string") latest.current.onSelectLine(id);
      });
      map.on("mouseenter", hit, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", hit, () => { map.getCanvas().style.cursor = ""; });

      readyRef.current = true;
      map.resize();
      draw(map, latest.current.lines, latest.current.stops, false);
      map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    });

    mapRef.current = map;
    return () => {
      mapRef.current = null;
      readyRef.current = false;
      mapEl.remove();
      // Opruimen terwijl de stijl nog laadt: wachten, anders laadt MapLibre
      // verder op een verwijderde kaart
      if (map.isStyleLoaded()) {
        map.remove();
      } else {
        const removeOnce = () => { map.off("error", removeOnce); map.remove(); };
        map.once("style.load", removeOnce);
        map.once("error", removeOnce);
      }
    };
  }, []);

  // Andere variant gekozen: opnieuw tekenen
  useEffect(() => {
    if (mapRef.current && readyRef.current) draw(mapRef.current, lines, stops, true);
  }, [lines, stops]);

  return <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-2xl border border-line bg-surface-3" />;
}
