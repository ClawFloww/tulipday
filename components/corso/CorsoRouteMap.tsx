"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  CORSO_STOPS, LICHTJES_CORSO, CorsoStopData, StopStatus,
  getStopStatuses, getCorsoPhase, msUntilCorso, getCorsoDate,
} from "@/lib/corsoData";
import { Clock, Star } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { tap } from "@/lib/haptics";
import { MAP_STYLE, tintMap } from "@/lib/mapStyle";
import { Badge } from "@/components/ui/Badge";
import { BottomSheet } from "@/components/ui/BottomSheet";

// Taalcode voor datumnotatie per app-taal
const DATE_LOCALE: Record<string, string> = { nl: "nl-NL", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", zh: "zh-CN" };

// ─── Color palette ─────────────────────────────────────────────────────────

const STATUS_COLOR: Record<StopStatus, string> = {
  passed:     "#22c55e",   // green
  current:    "#f97316",   // orange
  upcoming:   "#9ca3af",   // gray
  future_day: "#9ca3af",
};

const LICHTJES_COLOR = "#eab308"; // amber/gold

// ─── Countdown component ───────────────────────────────────────────────────

function Countdown({ targetMs }: { targetMs: number }) {
  const { t } = useT();
  const [ms, setMs] = useState(targetMs);
  useEffect(() => {
    const id = setInterval(() => setMs((prev) => Math.max(0, prev - 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const totalS = Math.floor(ms / 1000);
  const d = Math.floor(totalS / 86400);
  const h = Math.floor((totalS % 86400) / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = totalS % 60;

  if (d > 0) return <span>{t("corso.countdown_days", { d, h, m: String(m).padStart(2, "0") })}</span>;
  return <span>{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</span>;
}

// ─── Header banner ─────────────────────────────────────────────────────────

function CorsoHeader() {
  const { t, locale } = useT();
  const now = new Date();
  const year = now.getFullYear();
  const corsoDate = getCorsoDate(year);
  const dateStr = corsoDate.toLocaleDateString(DATE_LOCALE[locale] ?? "nl-NL", { day: "numeric", month: "long", year: "numeric" });
  const phase = getCorsoPhase(now);
  const remaining = msUntilCorso(now);

  return (
    <div className={`px-4 py-3 flex items-center justify-between gap-2
      ${phase === "live"
        ? "bg-corso text-on-primary"
        : "bg-surface-2 border-b border-line"}`}
    >
      <div>
        <p className={`text-caption font-semibold uppercase tracking-widest ${phase === "live" ? "opacity-80" : "text-ink-3"}`}>
          {t("corso.header_label")}
        </p>
        <p className={`text-headline ${phase === "live" ? "" : "text-ink"}`}>
          {phase === "live"      && t("corso.live_now")}
          {phase === "ended"     && t("corso.ended", { year })}
          {phase === "before"    && dateStr}
          {phase === "today_countdown" && t("corso.starts_today")}
        </p>
      </div>

      {(phase === "before" || phase === "today_countdown") && remaining > 0 && (
        <div className="text-right flex-shrink-0">
          <p className="text-caption text-ink-3">{t("corso.remaining")}</p>
          <p className="text-headline text-corso font-mono">
            <Countdown targetMs={remaining} />
          </p>
        </div>
      )}

      {phase === "live" && (
        <span className="flex-shrink-0 px-2.5 py-1 rounded-full border border-current text-label animate-pulse">
          {t("corso.live")}
        </span>
      )}
    </div>
  );
}

// ─── Bottom sheet ──────────────────────────────────────────────────────────

interface SheetStop extends CorsoStopData { status: StopStatus }

function StopSheetBody({ stop }: { stop: SheetStop }) {
  const { t } = useT();
  const color = STATUS_COLOR[stop.status];
  const statusLabel =
    stop.status === "passed"  ? t("corso.status_passed") :
    stop.status === "current" ? t("corso.status_current") :
                                t("corso.status_arrival");

  return (
    <div className="pb-1">
      <div className="flex items-center gap-3 mb-3">
        {/* Kleur volgt de kaartmarkering (MapLibre-hex) */}
        <div
          className="w-11 h-11 rounded-full flex items-center justify-center text-on-primary text-headline flex-shrink-0"
          style={{ backgroundColor: color }}
        >
          {stop.id}
        </div>
        <div>
          <h3 className="text-headline text-ink">{stop.plaats}</h3>
          <p className="text-label font-medium text-ink-3">{statusLabel}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Badge icon={<Clock size={12} aria-hidden />}>{stop.tijd}</Badge>
        {stop.tribune && <Badge>{t("corso.tribune")}</Badge>}
        {stop.pauze && <Badge>{t("corso.pause")}</Badge>}
      </div>

      {stop.infoKey && (
        <p className="text-body text-ink-2">{t(`corso.stop_info.${stop.infoKey}`)}</p>
      )}
    </div>
  );
}

function LichtjesSheetBody() {
  const { t } = useT();
  return (
    <div className="pb-1">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-11 h-11 rounded-full flex items-center justify-center text-on-primary bg-warning flex-shrink-0">
          <Star size={18} className="fill-current" aria-hidden />
        </div>
        <div>
          <h3 className="text-headline text-ink">{LICHTJES_CORSO.plaats}</h3>
          <p className="text-label text-warning">{t("corso.lichtjes_subtitle")}</p>
        </div>
      </div>
      <div className="mb-3">
        <Badge icon={<Clock size={12} aria-hidden />}>{t("corso.time_hour", { time: LICHTJES_CORSO.tijd })}</Badge>
      </div>
      <p className="text-body text-ink-2">{t(`corso.stop_info.${LICHTJES_CORSO.infoKey}`)}</p>
    </div>
  );
}

// ─── Main map component ────────────────────────────────────────────────────

type ActiveSheet =
  | { type: "stop"; stop: SheetStop }
  | { type: "lichtjes" }
  | null;

export function CorsoRouteMap() {
  const { t } = useT();
  // Als string (stabiel), zodat buildMarkers niet bij elke render opnieuw draait
  const tribuneLabel = t("corso.tribune");
  const mapRef     = useRef<HTMLDivElement>(null);
  const mapInst    = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const lichtjesMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [sheet, setSheet]         = useState<ActiveSheet>(null);
  const [statuses, setStatuses]   = useState<StopStatus[]>(() => getStopStatuses(new Date()));
  const closeSheet = useCallback(() => setSheet(null), []);

  // Refresh statuses every minute
  useEffect(() => {
    const id = setInterval(() => setStatuses(getStopStatuses(new Date())), 60_000);
    return () => clearInterval(id);
  }, []);

  // Init map
  useEffect(() => {
    if (!mapRef.current || mapInst.current) return;
    const map = new maplibregl.Map({
      container: mapRef.current,
      style: MAP_STYLE,
      center: [4.530, 52.310],
      zoom: 9.5,
      attributionControl: false,
    });
    tintMap(map);
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapInst.current = map;
    return () => { map.remove(); mapInst.current = null; };
  }, []);

  const buildMarkers = useCallback(() => {
    const map = mapInst.current;
    if (!map || !map.isStyleLoaded()) return;

    // ── Route line ────────────────────────────────────────────────────
    const coords = CORSO_STOPS.map((s) => [s.lng, s.lat]);
    const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
      properties: {},
    };

    if (map.getSource("route")) {
      (map.getSource("route") as maplibregl.GeoJSONSource).setData(geojson);
    } else {
      map.addSource("route", { type: "geojson", data: geojson });
      map.addLayer({ id: "route-line", type: "line", source: "route",
        paint: { "line-color": "#f43f5e", "line-width": 3, "line-opacity": 0.6, "line-dasharray": [2, 1.5] },
      });
    }

    // ── Clear old markers ─────────────────────────────────────────────
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // ── Stop markers ──────────────────────────────────────────────────
    CORSO_STOPS.forEach((stop, i) => {
      const status = statuses[i];
      const color  = STATUS_COLOR[status];

      const el = document.createElement("div");
      el.style.cssText = `
        width:34px; height:34px; border-radius:50%;
        background:${color}; border:2.5px solid white;
        box-shadow:0 2px 8px rgba(0,0,0,0.25);
        display:flex; align-items:center; justify-content:center;
        font-size:12px; font-weight:800; color:white;
        cursor:pointer; transition:transform 0.15s;
        font-family:system-ui,sans-serif;
      `;
      el.textContent = String(stop.id);

      if (stop.tribune) {
        const badge = document.createElement("div");
        badge.style.cssText = `
          position:absolute; top:-4px; right:-4px;
          width:14px; height:14px; border-radius:50%;
          background:#a855f7; border:1.5px solid white;
          display:flex; align-items:center; justify-content:center;
        `;
        badge.setAttribute("aria-label", tribuneLabel);
        el.style.position = "relative";
        el.appendChild(badge);
      }

      el.addEventListener("mouseenter", () => { el.style.transform = "scale(1.2)"; });
      el.addEventListener("mouseleave", () => { el.style.transform = "scale(1)"; });
      el.addEventListener("click", () => {
        tap();
        setSheet({ type: "stop", stop: { ...stop, status } });
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([stop.lng, stop.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });

    // ── Lichtjes marker ───────────────────────────────────────────────
    lichtjesMarkerRef.current?.remove();
    const lEl = document.createElement("div");
    lEl.style.cssText = `
      width:34px; height:34px; border-radius:50%;
      background:${LICHTJES_COLOR}; border:2.5px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,0.25);
      display:flex; align-items:center; justify-content:center;
      font-size:16px; cursor:pointer; transition:transform 0.15s;
    `;
    // Ster (lucide-vorm) in plaats van een emoji
    lEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    lEl.addEventListener("mouseenter", () => { lEl.style.transform = "scale(1.2)"; });
    lEl.addEventListener("mouseleave", () => { lEl.style.transform = "scale(1)"; });
    lEl.addEventListener("click", () => { tap(); setSheet({ type: "lichtjes" }); });

    lichtjesMarkerRef.current = new maplibregl.Marker({ element: lEl })
      .setLngLat([LICHTJES_CORSO.lng, LICHTJES_CORSO.lat])
      .addTo(map);
  }, [statuses, tribuneLabel]);

  // Re-build markers when statuses change or map loads
  useEffect(() => {
    const map = mapInst.current;
    if (!map) return;
    if (map.isStyleLoaded()) {
      buildMarkers();
    } else {
      map.once("load", buildMarkers);
    }
  }, [buildMarkers]);

  return (
    <div className="relative w-full flex flex-col" style={{ height: "calc(100dvh - 190px)" }}>
      {/* Status header */}
      <CorsoHeader />

      {/* Legend */}
      <div className="absolute top-16 left-3 z-10 bg-surface-2 rounded-xl px-3 py-2 shadow-sm space-y-1.5">
        {[
          { color: STATUS_COLOR.passed,  label: t("corso.legend_passed")   },
          { color: STATUS_COLOR.current, label: t("corso.legend_now")      },
          { color: STATUS_COLOR.upcoming,label: t("corso.legend_upcoming") },
          { color: LICHTJES_COLOR,       label: t("corso.legend_lichtjes") },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
            <span className="text-caption text-ink-2">{label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 flex-shrink-0 rounded-full border border-white" style={{ background: "#a855f7" }} aria-hidden />
          <span className="text-caption text-ink-2">{t("corso.tribune")}</span>
        </div>
      </div>

      {/* Map */}
      <div ref={mapRef} className="flex-1 w-full" />

      {/* Bottom sheet — kaart blijft bedienbaar */}
      <BottomSheet open={sheet !== null} onClose={closeSheet} modal={false} showClose>
        {sheet?.type === "stop"     && <StopSheetBody stop={sheet.stop} />}
        {sheet?.type === "lichtjes" && <LichtjesSheetBody />}
      </BottomSheet>
    </div>
  );
}
