"use client";

// Volledig-scherm turn-by-turn navigatie (fiets, wandel, auto).
// Elke GPS-fix wordt langs de actieve lijn gevolgd (lib/navigation/tracker):
// de hoofdroute, of een aanrij-/terugleidroute ("leg") van OSRM. Daaruit
// volgen de eerstvolgende afslag, resterende afstand en tijd, off-route-
// herberekening, aankomst bij stops en gesproken instructies.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp, ArrowLeft, ArrowRight, ArrowUpLeft, ArrowUpRight, CornerUpLeft, CornerUpRight,
  RotateCcw, RefreshCw, Navigation, Compass, Flag, Flower2, Layers, Locate, LocateOff, Volume2, VolumeX, SignalLow,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n-context";
import { flushNow, track } from "@/lib/analytics";
import { requestCompass, watchCompass } from "@/lib/compass";
import { setNavigationActivity } from "@/lib/nativeGeolocation";
import { trackPartnerEvent } from "@/lib/tracking/partnerEvents";
import { BLOOM_STATUSES, BLOOM_TONE, isBloomSeason, isBloomStatus, reportBloom } from "@/lib/bloomStatus";
import { tap, success as hapticSuccess } from "@/lib/haptics";
import { speak, cancelSpeech, getVoiceEnabled, setVoiceEnabled as persistVoiceEnabled, isVoiceSupported } from "@/lib/speech";
import { BLOOM_FIELD_MARGIN_M, nextBloomField, placeBloomFields, type BloomFieldInput } from "@/lib/navigation/bloomFields";
import { angleDiff, bearingAt, bearingDeg, distanceM, pointAt, project, type LngLat, type NavLine } from "@/lib/navigation/geometry";
import { maneuverKey, nextManeuverIndex, roundDistance, type Maneuver, type ManeuverKind } from "@/lib/navigation/maneuvers";
import { fetchOsrmRoute, type RoutedLine, type TravelMode } from "@/lib/navigation/osrm";
import { initialTrackState, trackFix, OFF_ROUTE_M, POOR_ACCURACY_M, type TrackState } from "@/lib/navigation/tracker";
import { blendedSpeed, initialPace, updatePace, type Pace } from "@/lib/navigation/pace";
import { keepScreenOn } from "@/lib/navigation/wakeLock";
import { lineBounds, pickHistoryFact, type HistoryFact, type PickedFact, type RoutePosition } from "@/lib/navigation/history";
import { MAP_STYLE_SATELLITE } from "@/lib/mapStyle";

import ManeuverBanner from "./ManeuverBanner";
import ThenPreview from "./ThenPreview";
import HistoryFactCard from "./HistoryFactCard";
import SpeedIndicator from "./SpeedIndicator";
import NavigationActionSheet from "./NavigationActionSheet";
import MapsPickerSheet from "./MapsPickerSheet";
import PhotoUploadSheet from "@/components/ui/PhotoUploadSheet";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { toast } from "@/components/ui/Toast";
import type { BloomStatus } from "@/lib/types";
import type { MapStyle, PuckFix } from "./NavigationMap";

const NavigationMap = dynamic(() => import("./NavigationMap"), { ssr: false });

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NavStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: string;
  bloom_status?: string | null;
  location_id?: string;
}

export interface NavRoute {
  name:            string;
  mode:            TravelMode;
  stops:           NavStop[];
  /** Hoofdroute; bij presetroutes de ongewijzigde BRouter-lijn. */
  line:            NavLine;
  maneuvers:       Maneuver[];
  /** Geschatte duur van de hoofdroute; 0 = onbekend. */
  durationMinutes: number;
  /** Aanrijroute van het startpunt naar het begin van de route. */
  approach:        RoutedLine | null;
}

type Leg = RoutedLine & { kind: "approach" | "rejoin"; joinAlong: number; id: number };

type Progress = {
  onLeg:    boolean;
  /** Plek langs de actieve lijn (leg of hoofdroute). */
  along:    number;
  mainAlong: number;
  offset:   number;
  rerouting: boolean;
};

// ─── Instellingen per vervoer ────────────────────────────────────────────────

// courseSpeed: vanaf deze snelheid (m/s) is de GPS-koers betrouwbaar genoeg
// om een verkeerde afslag aan de richting te herkennen
// historyAhead: zo ver vooruit langs de route verschijnt een weetje over een plek
// bloomFrom: vanaf deze afstand wordt een bloeiend veld zichtbaar op de kaart
// lookAhead: zoveel meter vooruit langs de route bepaalt hoe de kaart draait in bochten
// bloomScale: grotere veldjes waar de kaart verder uitgezoomd is
const MODE = {
  walk: { speed: 1.3,  zoom: 17.6, far: 100, near: 20, approachField: 150, courseSpeed: 0.8, historyAhead: 150, lookAhead: 8,  bloomFrom: 250, bloomScale: 1 },
  bike: { speed: 4.2,  zoom: 17.1, far: 200, near: 40, approachField: 200, courseSpeed: 2,   historyAhead: 300, lookAhead: 12, bloomFrom: 400, bloomScale: 1 },
  car:  { speed: 10,   zoom: 16.2, far: 500, near: 80, approachField: 400, courseSpeed: 3,   historyAhead: 500, lookAhead: 25, bloomFrom: 600, bloomScale: 1.6 },
} as const;

const ARRIVE_STOP_M    = 60;   // zo dichtbij een stop telt als aangekomen
const PASSED_STOP_M    = 120;  // zo ver voorbij een stop langs de route: overgeslagen
const FINISH_M         = 30;
const REJOIN_AHEAD_M   = 40;   // terugleiden naar iets vóór je, niet naar achter je
const REJOIN_SEARCH_M  = 1500; // zo ver vooruit langs de route zoeken naar het terugkeerpunt
const REROUTE_COOLDOWN = 4_000;  // tussen twee herberekeningen
const REROUTE_RETRY    = 12_000; // na een mislukte herberekening (geen toast-regen)
// Zoveel graden anders dan de route, zoveel fixes op rij: je rijdt de andere
// kant op en de kaart volgt je rijrichting in plaats van de lijn
const AGAINST_DEG      = 100;
const AGAINST_FIXES    = 2;
const COURSE_FROM_FIXES_M = 8;   // koers uit twee fixes als het toestel er geen geeft
// Gesproken afslag minstens zoveel seconden vooruit (fix-vertraging + uitspreken);
// bij hoge snelheid schuiven de afstanden uit MODE daarmee op
const ANNOUNCE_NEAR_S  = 7;
const ANNOUNCE_FAR_S   = 25;
const WEAK_ACCURACY_M  = 50;
const SIGNAL_LOST_MS   = 15_000;
// In de auto verschijnt een weetje pas als je (bijna) stilstaat: niet lezen tijdens het rijden
const CAR_STILL_MPS    = 2;
// Tussen twee meldingen van bloeiende velden die geen stop zijn: in volle bloei
// ligt er soms elke paar honderd meter een
const BLOOM_ALERT_COOLDOWN_MS = 2 * 60_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MANEUVER_ICON: Record<ManeuverKind, typeof ArrowUp> = {
  depart: Navigation, straight: ArrowUp, arrive: Flag, uturn: RotateCcw, roundabout: RefreshCw,
  slight_left: ArrowUpLeft, left: ArrowLeft, sharp_left: CornerUpLeft,
  slight_right: ArrowUpRight, right: ArrowRight, sharp_right: CornerUpRight,
};

function ManeuverIcon({ kind, size }: { kind: ManeuverKind; size: number }) {
  const Icon = MANEUVER_ICON[kind];
  return <Icon size={size} strokeWidth={2.6} aria-hidden />;
}

/**
 * Tijd langs de route: snelheid uit de opgegeven routeduur als die er is,
 * anders de gemiddelde snelheid per vervoer; onderweg bijgestuurd door het
 * gemeten tempo.
 */
function secondsFor(meters: number, line: NavLine, totalSeconds: number, mode: TravelMode, pace: Pace) {
  const planned = totalSeconds > 0 && line.length > 0 ? line.length / totalSeconds : MODE[mode].speed;
  return meters / blendedSpeed(planned, pace);
}

// ─── Hoofd-component ─────────────────────────────────────────────────────────

export default function NavigationView({ navRoute, locale }: { navRoute: NavRoute; locale: string }) {
  const router = useRouter();
  const { t }  = useT();
  const main   = navRoute.line;
  const cfg    = MODE[navRoute.mode];

  // Plek van elke stop langs de hoofdroute, op volgorde (rondjes komen langs dezelfde plek)
  const stopAlong = useMemo(() => {
    let min = 0;
    return navRoute.stops.map((s) => {
      const p = project(main, [s.lng, s.lat], min);
      if (!p || p.offset > 150) return null;
      min = p.along;
      return p.along;
    });
  }, [main, navRoute.stops]);

  // ── Staat ────────────────────────────────────────────────────────────────
  const [leg,        setLeg]        = useState<Leg | null>(() =>
    navRoute.approach ? { ...navRoute.approach, kind: "approach", joinAlong: 0, id: 1 } : null);
  const [progress,   setProgress]   = useState<Progress | null>(null);
  const [fix,        setFix]        = useState<PuckFix | null>(null);
  const [speed,      setSpeed]      = useState<number | null>(null);
  const [accuracy,   setAccuracy]   = useState<number | null>(null);
  const [pace,       setPace]       = useState<Pace>(initialPace);
  const [visited,    setVisited]    = useState<Set<number>>(new Set());
  const [finished,   setFinished]   = useState(false);
  const [gpsStatus,  setGpsStatus]  = useState<"waiting" | "active" | "lost" | "denied" | "unsupported">("waiting");
  const [locked,     setLocked]     = useState(true);
  // Safari vraagt pas na een tik toestemming voor het kompas
  const [compassState, setCompassState] = useState<"off" | "ask" | "on">("off");

  const [sheetExpanded,   setSheetExpanded]   = useState(false);
  const [showBloom,       setShowBloom]       = useState(false);
  const [showMapsPicker,  setShowMapsPicker]  = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [mapStyle,        setMapStyle]        = useState<MapStyle>("streets");
  const [voiceEnabled,    setVoiceEnabled]    = useState(false);
  const [bloomLocal,      setBloomLocal]      = useState<Record<string, BloomStatus>>({});
  const [flowerFields,    setFlowerFields]    = useState<BloomFieldInput[]>([]);
  const [historyFact,     setHistoryFact]     = useState<PickedFact | null>(null);

  // Refs voor de GPS-callback (die wordt één keer geregistreerd)
  const legRef       = useRef(leg);
  const mainTrack    = useRef<TrackState>(initialTrackState);
  const legTrack     = useRef<TrackState>(initialTrackState);
  const visitedRef   = useRef(visited);
  const finishedRef  = useRef(false);
  const stoppedRef   = useRef(false);   // nav_stop al gelogd
  const aliveRef     = useRef(false);   // scherm gemount (StrictMode mount/unmount/mount)
  const progressRef  = useRef<Progress | null>(null);
  const lastBearing  = useRef(0);
  const againstCount = useRef(0);
  const compass      = useRef<number | null>(null);
  const prevFix      = useRef<{ pos: LngLat; t: number } | null>(null);
  const lastFixAt    = useRef(0);
  const rerouting    = useRef(false);
  const lastReroute  = useRef(0);
  const legIds       = useRef(1);
  const alertedStops = useRef(new Set<number>());
  const spoken       = useRef(new Set<string>());
  const alertedBloom = useRef(new Set<string>());
  const lastBloomAt  = useRef(-Infinity);
  // Historische weetjes: geladen rond de route; getoond = id's die al voorbij kwamen
  const historyFacts   = useRef<HistoryFact[]>([]);
  const historyShown   = useRef(new Set<string>());
  const historyLastAt  = useRef<number | null>(null);
  const historyPending = useRef<PickedFact | null>(null);
  const historyOpen    = useRef(false);
  useEffect(() => { legRef.current = leg; }, [leg]);
  useEffect(() => { visitedRef.current = visited; }, [visited]);

  const currentStop = navRoute.stops.findIndex((_, i) => !visited.has(i));
  const activeStop  = currentStop === -1 ? null : navRoute.stops[currentStop];
  const isFlower    = activeStop?.category === "flower_field";
  // Afstand tot de plek van het getoonde weetje, zolang die nog vóór je ligt
  const historyAheadM = historyFact?.along != null && progress && !progress.onLeg ? historyFact.along - progress.mainAlong : null;
  const historyAhead  = historyAheadM !== null && historyAheadM > 15 ? historyAheadM : null;

  // ── Tekst ────────────────────────────────────────────────────────────────
  const formatDistance = (m: number) => {
    const { value, unit } = roundDistance(m);
    return `${value.toLocaleString(locale)} ${unit}`;
  };
  const spokenDistance = (m: number) => {
    const { value, unit } = roundDistance(m);
    return t(unit === "km" ? "navigation.dist_km" : "navigation.dist_m", { n: value.toLocaleString(locale) });
  };
  const actionText = (m: Maneuver) => t(maneuverKey(m), { exit: m.exit ?? "" });
  const fullInstruction = (m: Maneuver) =>
    m.street && m.kind !== "arrive" ? t("navigation.onto_street", { action: actionText(m), street: m.street }) : actionText(m);

  // ── Opstart: scherm aan, spraakvoorkeur, event ──────────────────────────
  useEffect(() => {
    if (isVoiceSupported()) setVoiceEnabled(getVoiceEnabled());
    const release = keepScreenOn();
    setNavigationActivity(navRoute.mode);
    track("nav_start", { mode: navRoute.mode, stops: navRoute.stops.length, approach: navRoute.approach !== null });
    for (const stop of navRoute.stops) {
      if (stop.location_id) trackPartnerEvent(stop.location_id, "route_started", { source: "route" });
    }
    return () => { release(); cancelSpeech(); setNavigationActivity(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { progressRef.current = progress; }, [progress]);

  // ── Kompas: de kaart draait mee met de telefoon (niet in de auto) ───────
  useEffect(() => {
    if (navRoute.mode === "car") return;
    let cancelled = false;
    requestCompass().then((r) => {
      if (!cancelled) setCompassState(r === "granted" ? "on" : r === "prompt" ? "ask" : "off");
    });
    return () => { cancelled = true; };
  }, [navRoute.mode]);

  useEffect(() => {
    if (compassState !== "on" || finished) return;
    const stop = watchCompass((heading) => { compass.current = heading; });
    return () => { stop(); compass.current = null; };
  }, [compassState, finished]);

  async function enableCompass() {
    tap();
    const granted = await requestCompass() === "granted";
    setCompassState(granted ? "on" : "off");
    if (!granted) toast.info(t("navigation.compass_denied"));
  }

  // ── Historische weetjes rond de route laden ──────────────────────────────
  useEffect(() => {
    if (main.coords.length === 0) return;
    const b = lineBounds(main);
    let cancelled = false;
    supabase
      .from("history_facts")
      .select("id, slug, kind, latitude, longitude, radius_m, year_label, title, body")
      .eq("is_active", true)
      .gte("latitude", b.minLat).lte("latitude", b.maxLat)
      .gte("longitude", b.minLng).lte("longitude", b.maxLng)
      .then(({ data }) => { if (!cancelled && data) historyFacts.current = data as HistoryFact[]; });
    return () => { cancelled = true; };
  }, [main]);

  // ── Bloemenvelden rond de route laden ────────────────────────────────────
  useEffect(() => {
    if (main.coords.length === 0) return;
    const b = lineBounds(main, BLOOM_FIELD_MARGIN_M);
    let cancelled = false;
    supabase
      .from("locations")
      .select("id, title, latitude, longitude, bloom_status")
      .eq("is_active", true)
      .eq("category", "flower_field")
      .gte("latitude", b.minLat).lte("latitude", b.maxLat)
      .gte("longitude", b.minLng).lte("longitude", b.maxLng)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setFlowerFields(data.map((l) => ({
          id: l.id, name: l.title, lat: l.latitude, lng: l.longitude,
          status: isBloomStatus(l.bloom_status) ? l.bloom_status : null,
        })));
      });
    return () => { cancelled = true; };
  }, [main]);

  // Je eigen melding onderweg telt meteen mee
  const bloomFields = useMemo(() => {
    const reported = new Map(navRoute.stops.flatMap((s) => (bloomLocal[s.id] ? [[s.location_id ?? s.id, bloomLocal[s.id]] as const] : [])));
    return placeBloomFields(flowerFields.map((f) => ({ ...f, status: reported.get(f.id) ?? f.status })), main, cfg.bloomScale);
  }, [flowerFields, bloomLocal, navRoute.stops, main, cfg.bloomScale]);

  useEffect(() => { historyOpen.current = historyFact !== null; }, [historyFact]);

  // Stabiel, zodat het kaartje zijn verdwijn-timer niet bij elke GPS-fix herstart
  const closeHistory = useCallback(() => setHistoryFact(null), []);

  // Weetje kiezen bij deze fix; in de auto wachten tot je stilstaat
  function checkHistory(pos: LngLat, acc: number | null, spd: number | null, route: RoutePosition, now: number) {
    if (historyOpen.current) return;
    if (!historyPending.current) {
      const next = pickHistoryFact(historyFacts.current, pos, route, cfg.historyAhead, acc, historyShown.current, historyLastAt.current, now);
      if (!next) return;
      historyShown.current.add(next.fact.id);
      historyPending.current = next;
    }
    if (navRoute.mode === "car" && (spd === null || spd > CAR_STILL_MPS)) return;
    historyLastAt.current = now;
    historyOpen.current = true;
    setHistoryFact(historyPending.current);
    historyPending.current = null;
  }

  // ── Afhaken meten: ook als het scherm niet via de stopknop sluit ────────
  // Terug (knop/gebaar) → unmount; app of tab sluiten → pagehide. Uitstellen
  // tot na de cleanup, zodat de StrictMode-remount in development niet telt.
  useEffect(() => {
    aliveRef.current = true;
    const onPageHide = () => { logStop("closed"); flushNow(); };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      aliveRef.current = false;
      window.removeEventListener("pagehide", onPageHide);
      setTimeout(() => { if (!aliveRef.current) logStop("back"); }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Herberekenen: OSRM vanaf hier terug naar de route ───────────────────
  async function reroute(pos: LngLat, current: Leg | null, course: number | null) {
    const now = Date.now();
    if (rerouting.current || now - lastReroute.current < REROUTE_COOLDOWN) return;
    rerouting.current = true;
    lastReroute.current = now;
    setProgress((p) => (p ? { ...p, rerouting: true } : p));
    if (voiceEnabled) speak(t("navigation.rerouting"), locale);

    // Doel: bij aanrijden het begin van de route; anders het dichtstbijzijnde stuk route vóór je
    let joinAlong: number;
    if (current?.kind === "approach") {
      joinAlong = 0;
    } else {
      const base = mainTrack.current.along ?? 0;
      // Niet onbegrensd vooruit: anders kan een stuk route dat kilometers verder
      // toevallig vlakbij langskomt het doel worden
      const ahead = project(main, pos, base, base + REJOIN_SEARCH_M, course);
      joinAlong = Math.min(main.length, Math.max(base, ahead?.along ?? base) + REJOIN_AHEAD_M);
    }
    const target = pointAt(main, joinAlong);
    // Met je rijrichting, zodat de nieuwe route niet met keren begint; vindt
    // OSRM in die richting niets, dan zonder
    const routed = await fetchOsrmRoute([pos, target], navRoute.mode, course)
      ?? (course !== null && !finishedRef.current ? await fetchOsrmRoute([pos, target], navRoute.mode) : null);
    rerouting.current = false;
    if (finishedRef.current) return;

    if (routed) {
      legIds.current += 1;
      const next: Leg = { ...routed, kind: current?.kind ?? "rejoin", joinAlong, id: legIds.current };
      legRef.current = next;
      legTrack.current = initialTrackState;
      setLeg(next);
      toast.info(t("navigation.rerouted"));
      track("nav_reroute", { mode: navRoute.mode });
    } else {
      lastReroute.current = Date.now() + REROUTE_RETRY - REROUTE_COOLDOWN;
      toast.error(t("navigation.reroute_failed"));
    }
    setProgress((p) => (p ? { ...p, rerouting: false } : p));
  }

  function leaveLeg(mainAlong: number) {
    legRef.current = null;
    legTrack.current = initialTrackState;
    mainTrack.current = { along: mainAlong, offCount: 0 };
    setLeg(null);
  }

  // ── GPS ──────────────────────────────────────────────────────────────────
  // De callback leest alles via refs; spraak en voorkeur via de ref hieronder
  const voiceRef = useRef(voiceEnabled);
  useEffect(() => { voiceRef.current = voiceEnabled; }, [voiceEnabled]);
  const handlerRef = useRef<(pos: GeolocationPosition) => void>(() => undefined);

  /** Kaartrichting bij een fix: de lijn, of je rijrichting als je ernaast of ertegenin rijdt. */
  function headingFor(line: NavLine, along: number, onRoute: boolean, course: number | null) {
    const lineBearing = bearingAt(line, along, cfg.lookAhead);
    const opposite = onRoute && course !== null && Math.abs(angleDiff(lineBearing, course)) > AGAINST_DEG;
    // Zonder koers (stilstand) blijft het zoals het was
    if (opposite) againstCount.current += 1;
    else if (course !== null || !onRoute) againstCount.current = 0;
    const against = onRoute && againstCount.current >= AGAINST_FIXES;
    const bearing = onRoute && !against ? lineBearing : course ?? lastBearing.current;
    lastBearing.current = bearing;
    return { bearing, against, course };
  }

  handlerRef.current = (geo: GeolocationPosition) => {
    if (finishedRef.current) return;
    const pos: LngLat = [geo.coords.longitude, geo.coords.latitude];
    const acc = Number.isFinite(geo.coords.accuracy) ? geo.coords.accuracy : null;
    const spd = geo.coords.speed !== null && Number.isFinite(geo.coords.speed) ? geo.coords.speed : null;
    const heading = geo.coords.heading;
    // Rijrichting alleen als je snel genoeg beweegt; zonder koers van het
    // toestel uit de vorige fix, als je daar duidelijk vandaan bent. Zegt het
    // toestel dat je (bijna) stilstaat, dan niet: twee ruisende fixes geven
    // anders een koers die "de andere kant op" lijkt
    let course = spd !== null && spd >= cfg.courseSpeed && heading !== null && Number.isFinite(heading) ? heading : null;
    const prev = prevFix.current;
    const slowPerDevice = spd !== null && spd < cfg.courseSpeed;
    if (course === null && heading === null && !slowPerDevice && prev && geo.timestamp - prev.t < 4000 && distanceM(prev.pos, pos) >= COURSE_FROM_FIXES_M
        && distanceM(prev.pos, pos) / Math.max(0.5, (geo.timestamp - prev.t) / 1000) >= cfg.courseSpeed) {
      course = bearingDeg(prev.pos, pos);
    }
    if (!prev || course !== null || geo.timestamp - prev.t >= 4000) prevFix.current = { pos, t: geo.timestamp };
    lastFixAt.current = Date.now();
    setGpsStatus("active");
    setSpeed(spd);
    setAccuracy(acc);
    setPace((p) => updatePace(p, spd, geo.timestamp, cfg.courseSpeed));

    let currentLeg = legRef.current;

    // Op een leg: terug op de hoofdroute of aan het eind van de leg → leg loslaten
    if (currentLeg) {
      const base = mainTrack.current.along ?? 0;
      const back = project(main, pos, Math.max(0, base - 40), currentLeg.joinAlong + 300, course);
      const legRes = trackFix(currentLeg.line, pos, acc, legTrack.current, course, geo.timestamp);
      const legDone = legRes && legRes.along >= currentLeg.line.length - 25;
      if ((back && back.offset < 15 && (currentLeg.kind === "rejoin" || back.along < 300)) || legDone) {
        leaveLeg(back && back.offset < 30 ? back.along : currentLeg.joinAlong);
        currentLeg = null;
      } else if (legRes) {
        legTrack.current = legRes.state;
        if (legRes.offRoute) reroute(pos, currentLeg, course);
        const direction = headingFor(currentLeg.line, legRes.along, legRes.onRoute, course);
        setFix({ point: legRes.onRoute ? legRes.point : pos, ...direction, accuracy: acc, speed: spd, along: legRes.onRoute ? legRes.along : null, onLeg: true, time: geo.timestamp });
        setProgress({ onLeg: true, along: legRes.along, mainAlong: currentLeg.joinAlong, offset: legRes.offset, rerouting: rerouting.current });
        checkHistory(pos, acc, spd, null, Date.now());
        return;
      }
    }

    // Hoofdroute
    const res = trackFix(main, pos, acc, mainTrack.current, course, geo.timestamp);
    if (!res) return;
    mainTrack.current = res.state;
    if (res.offRoute) reroute(pos, null, course);

    const direction = headingFor(main, res.along, res.onRoute, course);
    setFix({ point: res.onRoute ? res.point : pos, ...direction, accuracy: acc, speed: spd, along: res.onRoute ? res.along : null, onLeg: false, time: geo.timestamp });
    setProgress({ onLeg: false, along: res.along, mainAlong: res.along, offset: res.offset, rerouting: rerouting.current });
    checkHistory(pos, acc, spd, res.onRoute ? { line: main, along: res.along } : null, Date.now());

    // Stops: aangekomen, voorbij gereden, of bijna bij een bloemenveld
    const nextVisited = new Set(visitedRef.current);
    navRoute.stops.forEach((stop, i) => {
      if (nextVisited.has(i)) return;
      const sa = stopAlong[i];
      const direct = distanceM(pos, [stop.lng, stop.lat]);
      // Bij slechte GPS kan een fix zomaar binnen de straal vallen
      if (direct <= ARRIVE_STOP_M && (acc === null || acc <= POOR_ACCURACY_M)) {
        nextVisited.add(i);
        hapticSuccess();
        toast.success(t("navigation.arrived_at", { name: stop.name }));
        if (voiceRef.current) speak(t("navigation.arrived_at", { name: stop.name }), locale);
        return;
      }
      if (sa === null || !res.onRoute) return;
      if (res.along > sa + PASSED_STOP_M) { nextVisited.add(i); return; }
      const ahead = sa - res.along;
      if (stop.category === "flower_field" && ahead > 0 && ahead <= cfg.approachField && !alertedStops.current.has(i)) {
        alertedStops.current.add(i);
        tap();
        const msg = t("navigation.approaching_field", { name: stop.name, distance: spokenDistance(ahead) });
        toast.info(msg);
        if (voiceRef.current) speak(msg, locale);
      }
    });

    // Bloeiend veld vóór je dat geen stop is (stops hebben hun eigen melding)
    if (res.onRoute && Date.now() - lastBloomAt.current > BLOOM_ALERT_COOLDOWN_MS) {
      const next = nextBloomField(bloomFields, res.along, cfg.approachField, alertedBloom.current);
      if (next) {
        const { field, ahead } = next;
        alertedBloom.current.add(field.id);
        if (!navRoute.stops.some((s) => (s.location_id ?? s.id) === field.id)) {
          lastBloomAt.current = Date.now();
          tap();
          const msg = t("navigation.approaching_field", { name: field.name, distance: spokenDistance(ahead) });
          toast.info(msg);
          if (voiceRef.current) speak(msg, locale);
        }
      }
    }

    if (nextVisited.size !== visitedRef.current.size) {
      visitedRef.current = nextVisited;
      setVisited(nextVisited);
    }

    // Einde van de route
    if (res.onRoute && res.along >= main.length - FINISH_M) finish();
  };

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("unsupported");
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => handlerRef.current(pos),
      (err) => { if (err.code === err.PERMISSION_DENIED) setGpsStatus("denied"); },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
    // Signaal kwijt: al een tijd geen fix meer
    const lostTimer = setInterval(() => {
      if (lastFixAt.current && Date.now() - lastFixAt.current > SIGNAL_LOST_MS) {
        setGpsStatus((s) => (s === "active" ? "lost" : s));
      }
    }, 3000);
    return () => { navigator.geolocation.clearWatch(watchId); clearInterval(lostTimer); };
  }, []);

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinished(true);
    hapticSuccess();
    cancelSpeech();
    if (voiceRef.current) speak(t("navigation.m_arrive"), locale);
    track("nav_finish", { mode: navRoute.mode });
  }

  /** Logt nav_stop hooguit één keer per navigatie, en niet na aankomst. */
  function logStop(via: "button" | "back" | "closed") {
    if (finishedRef.current || stoppedRef.current) return;
    stoppedRef.current = true;
    const along = progressRef.current?.mainAlong ?? 0;
    track("nav_stop", {
      mode: navRoute.mode,
      progress: main.length > 0 ? Math.round((along / main.length) * 100) : 0,
      via,
    });
  }

  function stopNavigation() {
    logStop("button");
    router.back();
  }

  // ── Afgeleide waarden voor de weergave ──────────────────────────────────
  const activeManeuvers = leg?.maneuvers ?? navRoute.maneuvers;
  const along           = progress?.along ?? 0;
  const nextIdx         = nextManeuverIndex(activeManeuvers, along);
  const nextManeuver    = activeManeuvers[nextIdx] ?? null;
  const distToNext      = nextManeuver ? Math.max(0, nextManeuver.along - along) : 0;
  const offRoute        = progress !== null && progress.offset > OFF_ROUTE_M;

  const mainSeconds = navRoute.durationMinutes * 60;
  const remainingMain = Math.max(0, main.length - (leg ? leg.joinAlong : (progress?.mainAlong ?? 0)));
  const remainingLeg  = leg ? Math.max(0, leg.line.length - (progress?.onLeg ? along : 0)) : 0;
  const remainingM    = remainingMain + remainingLeg;
  const remainingS    = secondsFor(remainingMain, main, mainSeconds, navRoute.mode, pace)
    + (leg ? secondsFor(remainingLeg, leg.line, leg.durationS, navRoute.mode, pace) : 0);
  const etaMinutes    = Math.max(1, Math.round(remainingS / 60));
  const arrivalTime   = new Date(Date.now() + remainingS * 1000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

  // Zoom: dichterbij bij een afslag, verder weg bij hoge snelheid
  const zoom = cfg.zoom + (distToNext < cfg.near * 3 ? 0.7 : 0) - (speed !== null && speed > 12 ? 0.6 : 0);

  // ── Gesproken instructies ───────────────────────────────────────────────
  useEffect(() => {
    if (!voiceEnabled || !nextManeuver || !progress || offRoute || finished) return;
    const key = `${leg?.id ?? 0}:${nextIdx}`;
    const near = Math.max(cfg.near, (speed ?? 0) * ANNOUNCE_NEAR_S);
    const far  = Math.max(cfg.far, (speed ?? 0) * ANNOUNCE_FAR_S);
    // Komt de volgende afslag er vlak achteraan, dan meteen meezeggen: daarvoor
    // is na de eerste afslag geen tijd meer
    // (het eind van een aanrij-/terugleidroute is geen bestemming)
    const after = activeManeuvers[nextIdx + 1];
    const instruction = after && !(leg && after.kind === "arrive") && after.along - nextManeuver.along <= Math.max(cfg.near * 2, near)
      ? t("navigation.voice_then", { instruction: fullInstruction(nextManeuver), next: fullInstruction(after) })
      : fullInstruction(nextManeuver);
    if (distToNext <= near && !spoken.current.has(`${key}:near`)) {
      spoken.current.add(`${key}:near`).add(`${key}:far`);
      speak(instruction, locale);
    } else if (distToNext <= far && distToNext > near * 1.5 && !spoken.current.has(`${key}:far`)) {
      spoken.current.add(`${key}:far`);
      speak(t("navigation.voice_in", { distance: spokenDistance(distToNext), instruction }), locale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [distToNext, nextIdx, leg?.id, voiceEnabled, offRoute, finished]);

  function handleToggleVoice() {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    persistVoiceEnabled(next);
    if (next && nextManeuver) speak(fullInstruction(nextManeuver), locale);
  }

  function handleMarkArrived(idx: number) {
    if (idx < 0) return;
    const next = new Set(visited).add(idx);
    visitedRef.current = next;
    setVisited(next);
    hapticSuccess();
    if (next.size === navRoute.stops.length) finish();
  }

  async function handleBloomReport(status: BloomStatus) {
    if (!activeStop) return;
    setShowBloom(false);
    const result = await reportBloom(activeStop.location_id ?? activeStop.id, status);
    if (result === "ok") {
      setBloomLocal((prev) => ({ ...prev, [activeStop.id]: status }));
      toast.success(t("navigation.bloom_thanks"));
    } else {
      const key = { too_often: "bloom_too_often", off_season: "bloom_off_season", error: "bloom_failed" }[result];
      toast.error(t(`navigation.${key}`));
    }
  }

  // ── Aangekomen ─────────────────────────────────────────────────────────
  if (finished) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-surface pt-safe pb-safe">
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 280, damping: 18 }} className="mb-6">
          <Image src="/logo.png" alt="TulipDay" width={88} height={88} className="rounded-3xl shadow-lg" />
        </motion.div>
        <h2 className="text-title font-display text-ink mb-2">{t("active_route.completed")}</h2>
        <p className="text-body text-ink-2 mb-1">
          {navRoute.name} · <span className="font-mono">{formatDistance(main.length)}</span>
        </p>
        <p className="text-headline text-primary mb-10">{t("active_route.well_done")}</p>
        <Button fullWidth size="lg" className="max-w-sm" onClick={() => router.push(`/${locale}/home`)}>
          {t("common.back_home")}
        </Button>
      </div>
    );
  }

  // ── Geen GPS mogelijk: uitleg en een uitweg ─────────────────────────────
  if (gpsStatus === "denied" || gpsStatus === "unsupported") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 bg-surface pt-safe pb-safe">
        <EmptyState
          tone="error"
          icon={<LocateOff size={28} />}
          title={t("navigation.no_gps_title")}
          description={t(gpsStatus === "denied" ? "navigation.no_gps_body" : "navigation.no_gps_unsupported")}
          actionLabel={t("navigation.open_in_maps")}
          onAction={() => setShowMapsPicker(true)}
        />
        <Button variant="ghost" onClick={() => router.back()}>{t("common.back")}</Button>
        {showMapsPicker && activeStop && (
          <MapsPickerSheet stop={activeStop} mode={navRoute.mode} onClose={() => setShowMapsPicker(false)} />
        )}
      </div>
    );
  }

  // ── Inhoud van de instructiebanner ─────────────────────────────────────
  let bannerIcon: React.ReactNode;
  let bannerDistance: string;
  let bannerText: string;
  if (!progress) {
    bannerIcon = <Locate size={34} aria-hidden />;
    bannerDistance = t("navigation.locating");
    bannerText = navRoute.name;
  } else if (progress.rerouting) {
    bannerIcon = <RefreshCw size={34} className="animate-spin" aria-hidden />;
    bannerDistance = t("navigation.rerouting");
    bannerText = t("navigation.rerouting_body");
  } else if (offRoute) {
    bannerIcon = <RotateCcw size={34} aria-hidden />;
    bannerDistance = formatDistance(progress.offset);
    bannerText = t("navigation.back_to_route");
  } else if (nextManeuver) {
    bannerIcon = <ManeuverIcon kind={nextManeuver.kind} size={40} />;
    bannerDistance = formatDistance(distToNext);
    bannerText = nextManeuver.street && nextManeuver.kind !== "arrive"
      ? nextManeuver.street
      : actionText(nextManeuver);
  } else {
    bannerIcon = <ArrowUp size={40} aria-hidden />;
    bannerDistance = formatDistance(remainingM);
    bannerText = navRoute.name;
  }
  const bannerSub = progress && !offRoute && !progress.rerouting && nextManeuver?.street && nextManeuver.kind !== "arrive"
    ? actionText(nextManeuver)
    : leg?.kind === "approach" && !offRoute ? t("navigation.to_start") : null;

  // "Daarna": de afslag erna, alleen als die er vlak achteraan komt
  const thenManeuver = !offRoute && progress ? activeManeuvers[nextIdx + 1] : undefined;
  const showThen = thenManeuver && nextManeuver && thenManeuver.along - nextManeuver.along < 250;

  const signalProblem = gpsStatus === "lost" ? t("navigation.signal_lost")
    : accuracy !== null && accuracy > WEAK_ACCURACY_M ? t("navigation.weak_gps") : null;

  return (
    <div className="fixed inset-0 overflow-hidden bg-surface">
      {/* ── Kaart ───────────────────────────────────────────────────────── */}
      <div className="absolute inset-0">
        <NavigationMap
          route={main}
          leg={leg?.line ?? null}
          stops={navRoute.stops}
          activeStopIdx={currentStop}
          visitedStops={visited}
          bloomFields={bloomFields}
          bloomFrom={cfg.bloomFrom}
          fix={fix}
          compass={compass}
          mode={navRoute.mode}
          lookAhead={cfg.lookAhead}
          zoom={zoom}
          locked={locked}
          onUserPan={() => setLocked(false)}
          mapStyle={mapStyle}
          insets={{ top: 170, bottom: 110 }}
        />
      </div>

      {/* ── Instructie (boven) ──────────────────────────────────────────── */}
      <div className="absolute top-0 inset-x-0 z-20 px-3 pt-safe">
        <div className="pt-3">
          <ManeuverBanner
            icon={bannerIcon}
            distanceLabel={bannerDistance}
            streetName={bannerText}
            subLabel={bannerSub}
            muted={!progress || offRoute || progress.rerouting}
            closeLabel={t("navigation.stop")}
            onClose={stopNavigation}
          />
          {showThen && (
            <ThenPreview
              icon={<ManeuverIcon kind={thenManeuver.kind} size={14} />}
              label={t("navigation.after_that_label")}
              text={thenManeuver.street ?? actionText(thenManeuver)}
            />
          )}
          <AnimatePresence>
            {historyFact && (
              <HistoryFactCard
                key={historyFact.fact.id}
                fact={historyFact.fact}
                distanceLabel={historyAhead !== null ? t("navigation.history_ahead", { distance: formatDistance(historyAhead) }) : null}
                locale={locale}
                label={t("navigation.history_label")}
                closeLabel={t("navigation.history_close")}
                onClose={closeHistory}
              />
            )}
          </AnimatePresence>
          {signalProblem && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-caption text-warning shadow-md" role="status">
              <SignalLow size={14} aria-hidden /> {signalProblem}
            </div>
          )}
        </div>
      </div>

      {/* ── Knoppen rechts ──────────────────────────────────────────────── */}
      <div className="absolute right-3 z-30 flex flex-col gap-2" style={{ top: "calc(env(safe-area-inset-top) + 150px)" }}>
        {MAP_STYLE_SATELLITE && (
          <IconButton aria-label={t("navigation.layers_toggle")} onClick={() => setMapStyle((s) => (s === "streets" ? "satellite" : "streets"))}>
            <Layers size={18} className={mapStyle === "satellite" ? "text-primary" : undefined} />
          </IconButton>
        )}
        {isVoiceSupported() && (
          <IconButton aria-label={voiceEnabled ? t("navigation.voice_off") : t("navigation.voice_on")} onClick={handleToggleVoice}>
            {voiceEnabled ? <Volume2 size={18} className="text-primary" /> : <VolumeX size={18} className="text-ink-3" />}
          </IconButton>
        )}
        {isFlower && !leg && isBloomSeason() && (
          <IconButton aria-label={t("navigation.report_bloom")} onClick={() => setShowBloom(true)}>
            <Flower2 size={18} className="text-primary" />
          </IconButton>
        )}
      </div>

      {/* ── Links onder: snelheid · rechts onder: hercentreren ─────────── */}
      <div className="absolute inset-x-3 z-30 flex items-end justify-between pointer-events-none"
           style={{ bottom: "calc(env(safe-area-inset-bottom) + 100px)" }}>
        <div className="pointer-events-auto"><SpeedIndicator speedMps={speed} /></div>
        {!locked && fix && (
          <Button className="pointer-events-auto shadow-lg" icon={<Navigation size={16} aria-hidden />} onClick={() => { tap(); setLocked(true); }}>
            {t("navigation.recenter")}
          </Button>
        )}
        {locked && fix && compassState === "ask" && (
          <Button variant="secondary" className="pointer-events-auto shadow-lg" icon={<Compass size={16} aria-hidden />} onClick={enableCompass}>
            {t("navigation.compass_enable")}
          </Button>
        )}
      </div>

      {/* ── Onderbalk ───────────────────────────────────────────────────── */}
      <NavigationActionSheet
        etaLabel={etaMinutes >= 60
          ? t("navigation.duration_hm", { h: Math.floor(etaMinutes / 60), m: etaMinutes % 60 })
          : `${etaMinutes} ${t("navigation.minute_short")}`}
        distanceLabel={formatDistance(remainingM)}
        arrivalTime={arrivalTime}
        expanded={sheetExpanded}
        onToggle={() => setSheetExpanded((v) => !v)}
        onStop={stopNavigation}
        activeStop={activeStop}
        approachPhase={leg?.kind === "approach"}
        routeName={navRoute.name}
        stops={navRoute.stops}
        currentIdx={currentStop}
        visited={visited}
        isFlower={isFlower}
        reportedBloom={activeStop
          ? bloomLocal[activeStop.id] ?? (isBloomStatus(activeStop.bloom_status) ? activeStop.bloom_status : null)
          : null}
        onReportBloom={() => setShowBloom(true)}
        onTakePhoto={() => setShowPhotoUpload(true)}
        onMarkArrived={() => handleMarkArrived(currentStop)}
        onOpenMapsPicker={() => setShowMapsPicker(true)}
        t={t}
      />

      {/* ── Bloei melden ────────────────────────────────────────────────── */}
      <BottomSheet open={showBloom && activeStop !== null} onClose={() => setShowBloom(false)} title={activeStop?.name}>
        <p className="text-label text-primary mb-3">{t("navigation.bloom_question")}</p>
        <div className="flex flex-col gap-2">
          {BLOOM_STATUSES.map((status) => (
            <button key={status} type="button" onClick={() => handleBloomReport(status)}
                    className="flex min-h-touch items-center gap-3 rounded-2xl bg-surface-3 px-4 py-3 text-left text-body text-ink active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <span className={`h-3 w-3 flex-shrink-0 rounded-full ${BLOOM_TONE[status].dot}`} aria-hidden />
              <span>{t(`bloom.${status}`)}</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* ── Externe kaart-app (terugvaloptie) ───────────────────────────── */}
      {showMapsPicker && (leg?.kind === "approach" || !activeStop) && main.coords[0] && (
        <MapsPickerSheet
          stop={{ id: "route-start", name: navRoute.name, lat: main.coords[0][1], lng: main.coords[0][0], category: "route_start" }}
          mode={navRoute.mode}
          onClose={() => setShowMapsPicker(false)}
        />
      )}
      {showMapsPicker && leg?.kind !== "approach" && activeStop && (
        <MapsPickerSheet stop={activeStop} mode={navRoute.mode} onClose={() => setShowMapsPicker(false)} />
      )}

      {showPhotoUpload && activeStop && (
        <PhotoUploadSheet
          open
          locationId={activeStop.location_id ?? activeStop.id}
          onClose={() => setShowPhotoUpload(false)}
          onUploaded={() => setShowPhotoUpload(false)}
        />
      )}
    </div>
  );
}
