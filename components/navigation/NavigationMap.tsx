"use client";

// MapLibre-navigatiekaart in Google Maps-stijl. GPS levert ongeveer één fix per
// seconde; tussen twee fixes schuift de locatiestip per frame langs de route en
// draait de camera mee (heading-up). De stip rijdt door op de laatste snelheid
// (ook naast de route) en wordt zacht bijgestuurd als de volgende fix
// binnenkomt (lib/navigation/motion). Boven op de kaart is de rijrichting, of
// het kompas van de telefoon (lopend, en stilstaand op de fiets). Al het
// gladmaken gaat op tijd, niet per frame, zodat het op 30, 60 en 120 Hz
// hetzelfde voelt.
// Zoom en kanteling volgen de snelheid en komende afslag (prop `zoom`).

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_STYLE, MAP_STYLE_SATELLITE, MAP_STYLE_STREETS } from "@/lib/mapStyle";
import { addRouteLayers, routeLayerIds, setRouteLines } from "@/lib/mapLayers";
import { addMapIcons, CATEGORY_COLOR, categoryIconId, ICON_FINISH } from "@/lib/mapIcons";
import { bloomStrength, type BloomField } from "@/lib/navigation/bloomFields";
import { addBloomLayers, setBloomFields, setBloomStrength } from "@/lib/navigation/bloomLayers";
import { angleDiff, bearingAt, distanceM, pointAt, type LngLat, type NavLine } from "@/lib/navigation/geometry";
import { compassTau, followsCompass } from "@/lib/navigation/heading";
import { advanceAlong, advanceFree, movePoint, smooth } from "@/lib/navigation/motion";
import type { TravelMode } from "@/lib/navigation/osrm";
import type { Category } from "@/lib/types";

export type MapStyle = "streets" | "satellite";

export type PuckFix = {
  point:    LngLat;
  bearing:  number;
  /** Je rijdt over de route maar de andere kant op: `bearing` gaat voor de richting van de lijn. */
  against:  boolean;
  /** Gemeten rijrichting; null = onbekend (dan naast de route niet voorspellen). */
  course:   number | null;
  accuracy: number | null;
  /** GPS-snelheid in m/s; null = onbekend (dan uit de vorige fix geschat). */
  speed:    number | null;
  /** Plek langs de getoonde lijn, als de fix op die lijn ligt (voor animatie langs de route). */
  along:    number | null;
  onLeg:    boolean;
  /** Tijdstip van de fix (ms sinds 1970); de fix is al iets oud als hij binnenkomt. */
  time:     number;
};

export type MapStop = { id: string; lat: number; lng: number; category: string };

const STYLE_URLS: Record<MapStyle, string> = {
  streets:   MAP_STYLE_STREETS,
  satellite: MAP_STYLE_SATELLITE ?? MAP_STYLE_STREETS,
};

const NAV_PITCH  = 55;
// Tijdconstanten (ms) voor het gladmaken: na deze tijd is ~63% van het verschil weg
const BEARING_TAU = 300;
const ZOOM_TAU    = 400;
const PITCH_TAU   = 200;
const MAX_PREDICT_S = 2;    // niet verder vooruit voorspellen dan dit na de laatste fix
const MAX_FIX_AGE_MS = 1500; // ouder dan dit bij binnenkomst: klok niet te vertrouwen
const MIN_SPEED     = 0.5;  // langzamer = stilstaan, niet voorspellen
// Schermen met 3 beeldpunten per px tekenen anders 2,25× zoveel als nodig is
const MAX_PIXEL_RATIO = 2;
const COMPASS_STEP = 1;     // graden; kleinere verandering is ruis, dan blijft de kaart stil
const BLOOM_STEP  = 0.02;   // kleinere verandering van een veld is niet te zien
const JUMP_M        = 250;  // grotere sprong langs de lijn: rechtstreeks glijden
const ROUTES_SRC = "nav-routes";
const STOPS_SRC  = "nav-stops";
// MapLibre en DOM-markers lezen geen CSS-variabelen; volgt --color-info
const PUCK_BLUE  = "#1D6AFF";
const VISITED    = "#8C8C88";
const KNOWN_CATEGORIES = Object.keys(CATEGORY_COLOR);

interface Props {
  route:         NavLine;
  /** Aanrij- of terugleidroute die nu gevolgd wordt; de hoofdroute is dan gedimd. */
  leg:           NavLine | null;
  stops:         MapStop[];
  activeStopIdx: number;
  visitedStops:  Set<number>;
  /** Bloeiende velden langs de route; duidelijker naarmate de stip dichterbij is. */
  bloomFields:   BloomField[];
  /** Vanaf deze afstand (m) wordt een bloeiend veld zichtbaar. */
  bloomFrom:     number;
  fix:           PuckFix | null;
  /** Kompaskoers van de telefoon; null = geen (bruikbaar) kompas. Een ref: verandert vaak per seconde. */
  compass:       React.RefObject<number | null>;
  mode:          TravelMode;
  /** Zoveel meter vooruit langs de lijn bepaalt de richting in bochten. */
  lookAhead:     number;
  zoom:          number;
  locked:        boolean;
  onUserPan:     () => void;
  mapStyle:      MapStyle;
  /** Ruimte boven (instructiebanner) en onder (onderbalk) in px. */
  insets:        { top: number; bottom: number };
}

function stopsGeoJSON(stops: MapStop[], active: number, visited: Set<number>): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: stops.map((s, i) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      properties: {
        icon:    KNOWN_CATEGORIES.includes(s.category) ? categoryIconId(s.category as Category) : ICON_FINISH,
        color:   visited.has(i) ? VISITED : (CATEGORY_COLOR[s.category as Category] ?? CATEGORY_COLOR.flower_field),
        visited: visited.has(i),
        active:  i === active,
      },
    })),
  };
}

function setupLayers(map: maplibregl.Map) {
  addRouteLayers(map, ROUTES_SRC);
  addBloomLayers(map, routeLayerIds(ROUTES_SRC).casing);
  map.addSource(STOPS_SRC, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  // Gekleurde cirkel als vangnet zolang de iconen nog laden
  map.addLayer({
    id: `${STOPS_SRC}-dot`, type: "circle", source: STOPS_SRC,
    paint: {
      "circle-radius": ["case", ["get", "active"], 11, 8],
      "circle-color": ["get", "color"],
      "circle-stroke-color": "#FFFFFF",
      "circle-stroke-width": 2.5,
      "circle-pitch-alignment": "map",
    },
  });
  map.addLayer({
    id: `${STOPS_SRC}-icon`, type: "symbol", source: STOPS_SRC,
    layout: {
      "icon-image": ["get", "icon"],
      "icon-size": ["case", ["get", "active"], 1.15, 0.85],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-pitch-alignment": "viewport",
    },
    paint: { "icon-opacity": ["case", ["get", "visited"], 0.45, 1] },
  });
  addMapIcons(map);
}

/** Meters per schermpixel op deze breedte en zoom (512px-tegels). */
function metersPerPixel(lat: number, zoom: number) {
  return (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / 2 ** (zoom + 9);
}

function createPuck(): { el: HTMLDivElement; accuracy: HTMLDivElement; cone: HTMLDivElement } {
  const el = document.createElement("div");
  el.style.cssText = "position:relative;width:22px;height:22px;pointer-events:none;";

  const accuracy = document.createElement("div");
  accuracy.style.cssText = `position:absolute;left:50%;top:50%;width:0;height:0;border-radius:50%;transform:translate(-50%,-50%);background:${PUCK_BLUE}1F;border:1px solid ${PUCK_BLUE}55;`;

  // Lichtbundel in de looprichting
  const cone = document.createElement("div");
  cone.innerHTML = `<svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="nav-beam" cx="32" cy="32" r="32" gradientUnits="userSpaceOnUse">
      <stop offset="0.3" stop-color="${PUCK_BLUE}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${PUCK_BLUE}" stop-opacity="0"/>
    </radialGradient></defs>
    <path d="M32 32 L14 2 A34 34 0 0 1 50 2 Z" fill="url(#nav-beam)"/>
  </svg>`;
  cone.style.cssText = "position:absolute;left:-21px;top:-21px;width:64px;height:64px;";

  const dot = document.createElement("div");
  dot.style.cssText = `position:absolute;inset:0;border-radius:50%;background:${PUCK_BLUE};border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);`;

  el.append(accuracy, cone, dot);
  return { el, accuracy, cone };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Target = PuckFix & {
  /** Lijn waar `along` op slaat; null als de fix niet op een lijn ligt. */
  line:  NavLine | null;
  at:    number;
  /** Snelheid langs de lijn voor de voorspelling, m/s. */
  speed: number;
  /** Echte snelheid, ook als je tegen de route in rijdt, m/s. */
  moving: number;
};
type Shown = { point: LngLat; along: number | null; line: NavLine | null; bearing: number };

export default function NavigationMap({
  route, leg, stops, activeStopIdx, visitedStops, bloomFields, bloomFrom, fix, compass, mode, lookAhead,
  zoom, locked, onUserPan, mapStyle, insets,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<maplibregl.Map | null>(null);

  // Laatste props voor de animatielus en voor herstel na een stijlwissel
  const live = useRef({ route, leg, stops, activeStopIdx, visitedStops, bloomFields, bloomFrom, mode, lookAhead, zoom, locked, onUserPan, insets });
  live.current = { route, leg, stops, activeStopIdx, visitedStops, bloomFields, bloomFrom, mode, lookAhead, zoom, locked, onUserPan, insets };

  // Laatste fix (doel) en wat er nu getoond wordt
  const target     = useRef<Target | null>(null);
  const shown      = useRef<Shown | null>(null);
  const camZoom    = useRef(zoom);
  const bloomK     = useRef<number[]>([]); // getoonde sterkte per bloeiend veld
  const freeUntil  = useRef(0); // camera even niet aansturen (tijdens hercentreren)

  const pushData = (map: maplibregl.Map) => {
    const p = live.current;
    setRouteLines(map, ROUTES_SRC, [
      { id: "route", coords: p.route.coords, selected: !p.leg },
      ...(p.leg ? [{ id: "leg", coords: p.leg.coords, selected: true }] : []),
    ]);
    const src = map.getSource(STOPS_SRC) as maplibregl.GeoJSONSource | undefined;
    src?.setData(stopsGeoJSON(p.stops, p.activeStopIdx, p.visitedStops));
  };

  const pushBloom = (map: maplibregl.Map) => {
    bloomK.current = []; // de animatielus zet de sterkte opnieuw
    setBloomFields(map, live.current.bloomFields);
  };

  // ── Kaart (één keer) + animatielus ──────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    const first = live.current.route.coords[0] ?? [4.55, 52.26];
    const map = new maplibregl.Map({
      container: containerRef.current,
      style:     STYLE_URLS[mapStyle],
      center:    first,
      zoom:      15,
      pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    map.on("style.load", () => {
      if (!map.getSource(ROUTES_SRC)) setupLayers(map);
      pushData(map);
      pushBloom(map);
    });

    // Weigert MapTiler (key, domein of quotum), dan de gewone kaart; anders
    // blijft alleen de lege achtergrond over
    let fellBack = false;
    map.on("error", (e: { error?: { url?: unknown; status?: unknown } }) => {
      const url = e.error?.url;
      if (fellBack || typeof url !== "string" || !url.includes("api.maptiler.com")) return;
      if (e.error?.status === 404) return; // ontbrekende tegel, geen weigering
      fellBack = true;
      map.setStyle(MAP_STYLE);
    });

    // Handmatig schuiven, zoomen of draaien → camera loslaten
    const release = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent && live.current.locked) live.current.onUserPan();
    };
    map.on("dragstart", release);
    map.on("zoomstart", release);
    map.on("rotatestart", release);
    map.on("pitchstart", release);

    const puck = createPuck();
    const marker = new maplibregl.Marker({ element: puck.el, rotationAlignment: "map", pitchAlignment: "map" });
    let markerAdded = false;
    let lastAccPx = -1;

    let frame = 0;
    let lastFrame = 0;
    let onCompass = false;
    let compassGoal: number | null = null;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // Na een pauze (scherm uit, tab weg) niet in één keer een grote stap
      const dt = lastFrame ? Math.min(100, now - lastFrame) : 16;
      lastFrame = now;
      const tg = target.current;
      if (!tg) return;
      const p = live.current;

      const prev = shown.current;
      let next: Shown;
      if (!prev) {
        next = { point: tg.point, along: tg.along, line: tg.line, bearing: tg.bearing };
      } else {
        // Na MAX_PREDICT_S zonder nieuwe fix niet verder doorrijden
        const since = (now - tg.at) / 1000;
        const ahead = tg.speed * Math.min(MAX_PREDICT_S, since);
        const drive = since < MAX_PREDICT_S ? tg.speed : 0;
        let goalBearing = tg.bearing;
        if (tg.line && tg.along !== null) {
          // Op de lijn: vooruit voorspellen met de snelheid sinds de fix
          const predicted = Math.min(tg.line.length, tg.along + ahead);
          if (prev.line === tg.line && prev.along !== null && Math.abs(predicted - prev.along) < JUMP_M) {
            const along = Math.min(tg.line.length, advanceAlong(prev.along, predicted, drive, dt));
            next = { point: pointAt(tg.line, along), along, line: tg.line, bearing: prev.bearing };
          } else {
            // Andere lijn of grote sprong: rechtstreeks erheen glijden, dan weer langs de lijn
            const goal = pointAt(tg.line, predicted);
            // Met de rijsnelheid erbij, anders haalt de stip de lijn in de auto nooit in
            const point = advanceFree(prev.point, goal, bearingAt(tg.line, predicted), drive, dt);
            const close = distanceM(point, goal) < 3;
            next = { point: close ? goal : point, along: close ? predicted : null, line: close ? tg.line : null, bearing: prev.bearing };
          }
          // Richting van de lijn op de getoonde plek: draait mee door bochten
          if (next.along !== null && !tg.against) goalBearing = bearingAt(tg.line, next.along, p.lookAhead);
        } else {
          // Naast de route: doorrijden in de gemeten rijrichting
          const predicted = tg.course === null ? tg.point : movePoint(tg.point, tg.course, ahead);
          const point = advanceFree(prev.point, predicted, tg.course ?? 0, tg.course === null ? 0 : drive, dt);
          next = { point, along: null, line: null, bearing: prev.bearing };
        }

        // Kompas of rijrichting boven
        const heading = compass.current;
        onCompass = heading !== null && followsCompass(p.mode, tg.moving, onCompass);
        if (!onCompass || heading === null) compassGoal = null;
        else if (compassGoal === null || Math.abs(angleDiff(compassGoal, heading)) >= COMPASS_STEP) compassGoal = heading;
        const turn = angleDiff(prev.bearing, compassGoal ?? goalBearing);
        next.bearing = (prev.bearing + turn * smooth(dt, compassGoal === null ? BEARING_TAU : compassTau(turn)) + 360) % 360;
      }
      shown.current = next;
      const { point, bearing } = next;

      marker.setLngLat(point).setRotation(bearing);
      if (!markerAdded) { marker.addTo(map); markerAdded = true; }

      // Nauwkeurigheidscirkel in echte meters
      const accPx = tg.accuracy ? Math.min(400, tg.accuracy / metersPerPixel(point[1], map.getZoom())) : 0;
      if (Math.abs(accPx - lastAccPx) > 0.5) {
        lastAccPx = accPx;
        const size = accPx > 14 ? accPx * 2 : 0;
        puck.accuracy.style.width = puck.accuracy.style.height = `${size}px`;
      }

      // Bloeiende velden: duidelijker naarmate de stip dichterbij komt
      if (map.getSource(ROUTES_SRC)) {
        p.bloomFields.forEach((f, i) => {
          const k = bloomStrength(f, point, p.bloomFrom);
          const prevK = bloomK.current[i] ?? 0;
          if (k === prevK || (Math.abs(k - prevK) < BLOOM_STEP && k !== 0 && k !== 1)) return;
          bloomK.current[i] = k;
          setBloomStrength(map, i, k);
        });
      }

      // Camera volgt. Niet wachten op isStyleLoaded(): die is false zolang er
      // tegels laden, en onderweg laden er bijna altijd tegels
      if (p.locked && now > freeUntil.current) {
        camZoom.current = lerp(camZoom.current, p.zoom, smooth(dt, ZOOM_TAU));
        const cam = map.getCenter();
        const moved = Math.abs(cam.lng - point[0]) + Math.abs(cam.lat - point[1]) > 1e-7
          || Math.abs(angleDiff(map.getBearing(), bearing)) > 0.05
          || Math.abs(map.getZoom() - camZoom.current) > 0.002
          || Math.abs(map.getPitch() - NAV_PITCH) > 0.1;
        if (moved) {
          map.jumpTo({
            center:  point,
            bearing,
            zoom:    camZoom.current,
            pitch:   lerp(map.getPitch(), NAV_PITCH, smooth(dt, PITCH_TAU)),
          });
        }
      }
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
    // De kaart wordt één keer gemaakt; de lus leest actuele props via refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Nieuwe GPS-fix → nieuw doel voor de stip ────────────────────────────
  useEffect(() => {
    if (!fix) return;
    // Voorspellen vanaf het moment van meten, niet van binnenkomst: dat haalt
    // de vertraging van de GPS-keten weg
    const age = Date.now() - fix.time;
    const now = performance.now() - (age > 0 && age < MAX_FIX_AGE_MS ? age : 0);
    const p = live.current;
    const line = fix.along === null ? null : fix.onLeg ? p.leg : p.route;
    const prev = target.current;
    // Snelheid langs de lijn: van de GPS, of geschat uit de vorige fix
    // (achteruit over de lijn, bijvoorbeeld na keren: niet vooruit voorspellen)
    let speed = fix.speed ?? 0;
    if (line && prev?.line === line && prev.along !== null && fix.along !== null) {
      const dt = (now - prev.at) / 1000;
      const alongSpeed = dt > 0.2 ? (fix.along - prev.along) / dt : 0;
      if (fix.speed === null) speed = alongSpeed;
      else if (alongSpeed < -MIN_SPEED) speed = 0;
    }
    speed = speed < MIN_SPEED ? 0 : Math.min(speed, 45);
    target.current = { ...fix, line, at: now, speed, moving: fix.speed ?? speed };
  }, [fix]);

  // ── Routes en stops bijwerken ───────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (map?.getSource(ROUTES_SRC)) pushData(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, leg, stops, activeStopIdx, visitedStops]);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.getSource(ROUTES_SRC)) pushBloom(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloomFields]);

  // ── Ruimte voor banner en onderbalk: de stip staat in het onderste deel ─
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el) return;
    const apply = () => {
      const h = el.clientHeight;
      // Stip op ~70% van de hoogte, zoals in een navigatie-app
      map.setPadding({ top: Math.max(insets.top, h * 0.45), bottom: insets.bottom, left: 0, right: 0 });
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [insets.top, insets.bottom]);

  // ── Hercentreren: vloeiend terug naar de stip ──────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    const s = shown.current;
    if (!locked || !map || !s) return;
    freeUntil.current = performance.now() + 700;
    camZoom.current = live.current.zoom;
    map.easeTo({ center: s.point, bearing: s.bearing, zoom: camZoom.current, pitch: NAV_PITCH, duration: 650 });
  }, [locked]);

  // ── Stijl wisselen (straten ↔ satelliet) ────────────────────────────────
  const styleRef = useRef(mapStyle);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === mapStyle) return;
    styleRef.current = mapStyle;
    // setStyle gooit bronnen en lagen weg; "style.load" zet ze terug
    map.setStyle(STYLE_URLS[mapStyle]);
  }, [mapStyle]);

  return <div ref={containerRef} className="w-full h-full" />;
}
