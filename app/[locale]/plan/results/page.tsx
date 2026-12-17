"use client";

// Toont de gegenereerde dagroute op basis van het plannerprofield.
// Laadt locaties uit Supabase, scoort en ordent ze, bouwt tijdblokken.

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowLeft, Baby, Bike, Bookmark, BookmarkCheck, Camera, Car, Check, Clock, Flower2, Footprints, Info, MapPin, MapPinOff, Play, Route, Users } from "lucide-react";
import { fetchBloomForecasts } from "@/lib/bloomForecast";
import { isBloomSeason, isBloomStatus } from "@/lib/bloomStatus";
import { success, tap } from "@/lib/haptics";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n-context";
import { locationPath } from "@/lib/links";
import { fetchOsrmRoute } from "@/lib/navigation/osrm";
import { isCandidate, isOffSeason, meetsNeeds, scoreLocation } from "@/lib/planner/scoring";
import { buildRouteVariants } from "@/lib/planner/routeOptimizer";
import { insertPause, suggestPause } from "@/lib/planner/pause";
import { formatDuration } from "@/lib/routeLabels";
import { trackPartnerEvent } from "@/lib/tracking/partnerEvents";
import { PLANNER_PROFILE_KEY, PLANNER_RESULT_KEY } from "@/lib/planner/types";
import { Badge } from "@/components/ui/Badge";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import type { RouteLine } from "@/lib/mapLayers";
import type { TravelMode } from "@/lib/navigation/osrm";
import type { PauseOption } from "@/lib/planner/pause";
import type { PlannerProfile, DayPlan, LocationCandidate, RouteVariant, RouteVariantId, Vibe } from "@/lib/planner/types";
import { unsplashLoader } from "@/lib/unsplash";

// MapLibre alleen in de browser
const PlanMap = dynamic(() => import("@/components/planner/PlanMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-56 rounded-2xl" />,
});

const ROUTE_KEY = "tulipday_active_route";

// Toegangstype: label (bestaande access.*-sleutels) en toon
const ACCESS: Record<string, { key: string; tone: "success" | "neutral" | "warning" }> = {
  public_access:     { key: "access.public",   tone: "success" },
  roadside_only:     { key: "access.roadside", tone: "neutral" },
  private_view_only: { key: "access.private",  tone: "warning" },
};

// Drukte 1-5 → bestaande location.crowd_*-sleutels
const CROWD: { key: string; tone: "success" | "warning" | "danger" }[] = [
  { key: "location.crowd_very_quiet", tone: "success" },
  { key: "location.crowd_quiet",      tone: "success" },
  { key: "location.crowd_moderate",   tone: "warning" },
  { key: "location.crowd_busy",       tone: "warning" },
  { key: "location.crowd_very_busy",  tone: "danger"  },
];

const VIBE_LABEL: Record<Vibe, string> = {
  bloemen:    "planner.vibe.flowers",
  fotografie: "planner.vibe.photography",
  cultuur:    "planner.vibe.culture",
  eten:       "planner.vibe.food",
  natuur:     "planner.vibe.nature",
};

function formatTime(minutesAfter9: number): string {
  const total = 9 * 60 + minutesAfter9;
  const h     = Math.floor(total / 60);
  const m     = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function TravelIcon({ transport }: { transport: string }) {
  if (transport === "cycling") return <Bike    size={12} />;
  if (transport === "car")     return <Car     size={12} />;
  return                              <Footprints size={12} />;
}

function TransportPill({ transport }: { transport: string }) {
  if (transport === "cycling") return <Bike    size={14} />;
  if (transport === "car")     return <Car     size={14} />;
  return                              <Footprints size={14} />;
}

export default function PlanResultsPage() {
  const router          = useRouter();
  const { locale }      = useParams<{ locale: string }>();
  const { t }           = useT();

  const [variants,  setVariants]  = useState<RouteVariant[]>([]);
  const [variantId, setVariantId] = useState<RouteVariantId>("recommended");
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(false);
  const [saved,   setSaved]   = useState(false);
  // Wensen uit "Houd rekening met"; "Zoek zonder deze wensen" rekent opnieuw
  const [hasNeeds,  setHasNeeds]  = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Pauzevoorstel voor kinderen: kinderplekken (ook speeltuinen) en wat de gebruiker koos per variant
  const [kidsPlaces,  setKidsPlaces]  = useState<LocationCandidate[]>([]);
  const [viewingSaved, setViewingSaved] = useState(false);
  const [pauseChoice, setPauseChoice] = useState<Partial<Record<RouteVariantId, { added: boolean; index: number }>>>({});

  useEffect(() => {
    async function compute() {
      // ?saved=1: de bewaarde dagroute tonen zoals hij is opgeslagen
      if (new URLSearchParams(window.location.search).get("saved") === "1") {
        const stored = localStorage.getItem(PLANNER_RESULT_KEY);
        const savedPlan = stored ? (JSON.parse(stored) as DayPlan) : null;
        if (savedPlan?.stops?.length) {
          setVariants([{ id: "recommended", plan: savedPlan }]);
          setSaved(true);
          setViewingSaved(true);
          setLoading(false);
          return;
        }
      }

      const raw = localStorage.getItem(PLANNER_PROFILE_KEY);
      if (!raw) { router.replace(`/${locale}/plan`); return; }
      const profile: PlannerProfile = JSON.parse(raw);
      const needs = profile.needs ?? [];
      setHasNeeds(needs.length > 0);

      const { data: locations, error: dbError } = await supabase
        .from("locations")
        .select("id, title, slug, latitude, longitude, category, bloom_status, access_type, photo_score, crowd_score, image_url, opening_hours, tags")
        .eq("is_active", true)
        .not("latitude", "is", null)
        .not("longitude", "is", null);

      if (dbError || !locations?.length) {
        setError(true);
        setLoading(false);
        return;
      }

      const forecasts = isBloomSeason() ? await fetchBloomForecasts() : new Map();
      const candidates = (locations as LocationCandidate[])
        .filter((l) => isCandidate(l) && meetsNeeds(l, needs))
        .map((l) => ({ ...l, forecast: forecasts.get(l.id) ?? null }));
      setKidsPlaces((locations as LocationCandidate[]).filter((l) => (l.tags ?? []).includes("kids")));
      setPauseChoice({});
      const offSeason = isOffSeason(candidates);
      const scored  = candidates.map((loc) => scoreLocation(loc, profile, offSeason));
      setVariants(buildRouteVariants(scored, profile));
      setLoading(false);
    }

    compute().catch(() => {
      setError(true);
      setLoading(false);
    });
  }, [locale, router, reloadKey]);

  const current = variants.find((v) => v.id === variantId) ?? variants[0] ?? null;
  const plan: DayPlan | null = current?.plan ?? null;

  const pause = useMemo(
    () => (plan && current && !viewingSaved && !pauseChoice[current.id] ? suggestPause(plan, kidsPlaces) : null),
    [plan, current, viewingSaved, pauseChoice, kidsPlaces],
  );

  // Alleen de gekozen variant op de kaart (andere varianten via de chips), langs
  // de weg via OSRM; tot die er is, of als dat mislukt, recht van stop naar stop
  const stopCoords = useMemo(
    () => (plan?.stops ?? []).map((s) => [s.lng, s.lat] as [number, number]),
    [plan],
  );
  const stopKey = stopCoords.map((c) => c.join(",")).join(";");
  const [road, setRoad] = useState<{ key: string; coords: [number, number][] } | null>(null);
  useEffect(() => {
    if (!plan || stopCoords.length < 2) return;
    let cancelled = false;
    const mode: TravelMode = plan.profile.transport === "car" ? "car" : plan.profile.transport === "walking" ? "walk" : "bike";
    fetchOsrmRoute(stopCoords, mode).then((r) => {
      if (!cancelled && r) setRoad({ key: stopKey, coords: r.line.coords });
    });
    return () => { cancelled = true; };
  }, [plan, stopCoords, stopKey]);
  const mapLines: RouteLine[] = useMemo(
    () => (current ? [{
      id:       current.id,
      coords:   road?.key === stopKey ? road.coords : stopCoords,
      selected: true,
    }] : []),
    [current, road, stopKey, stopCoords],
  );
  const mapStops = useMemo(() => plan?.stops ?? [], [plan]);

  // Partners zien hoe vaak hun plek als stop in een dagplanning stond (1× per sessie)
  useEffect(() => {
    for (const stop of plan?.stops ?? []) trackPartnerEvent(stop.id, "shown_on_route", { source: "route" });
  }, [plan]);

  function chooseVariant(id: string) {
    const next = variants.find((v) => v.id === id);
    if (!next || next.plan === plan) return;
    setVariantId(next.id);
    setSaved(false);
  }

  function addPause(option: PauseOption) {
    if (!plan || !current || !pause) return;
    tap();
    const next = insertPause(plan, pause.afterIndex, option);
    setVariants((vs) => vs.map((v) => (v.id === current.id ? { ...v, plan: next } : v)));
    setPauseChoice((c) => ({ ...c, [current.id]: { added: true, index: pause.afterIndex + 1 } }));
    setSaved(false);
  }

  function skipPause() {
    if (!current) return;
    setPauseChoice((c) => ({ ...c, [current.id]: { added: false, index: -1 } }));
  }

  function searchWithoutNeeds() {
    const raw = localStorage.getItem(PLANNER_PROFILE_KEY);
    if (!raw) return;
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify({ ...JSON.parse(raw), needs: [] }));
    setVariantId("recommended");
    setSaved(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  // Terug naar de vragen, met de keuzes van deze route ingevuld
  function adjust() {
    if (plan) localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify(plan.profile));
    router.replace(`/${locale}/plan`);
  }

  function savePlan() {
    if (!plan) return;
    localStorage.setItem(PLANNER_RESULT_KEY, JSON.stringify(plan));
    setSaved(true);
    success();
    toast.success(t("plan_results.saved_toast"));
  }

  function startRoute() {
    if (!plan) return;

    const activityMap: Record<string, string> = {
      walking: "walking",
      cycling: "cycling",
      car:     "car",
    };
    const activity = activityMap[plan.profile.transport] ?? "cycling";

    const route = {
      name:             t("plan_results.route_name", { group: t(`planner.group.${plan.profile.group}`) }),
      fields:           plan.stops.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng })),
      geometry: {
        type:        "LineString",
        // Van de eerste naar de laatste stop, zoals de tijdlijn; een lijn heeft
        // minstens twee punten nodig, dus bij één stop wordt die herhaald
        coordinates: (plan.stops.length > 1 ? plan.stops : [plan.stops[0], plan.stops[0]])
          .map((s) => [s.lng, s.lat] as [number, number]),
      },
      distanceKm:       plan.distanceKm,
      estimatedMinutes: plan.totalMin,
    };
    localStorage.setItem(ROUTE_KEY, JSON.stringify({ route, activity }));
    router.push(`/${locale}/navigate?generated=true`);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-surface px-5 pt-safe" role="status" aria-label={t("plan_results.building")}>
        <div className="space-y-3 pt-6">
          <Skeleton variant="text" lines={2} className="mb-4" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (error || !plan || !plan.stops.length) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-6">
        <EmptyState
          tone={error ? "error" : "neutral"}
          icon={<MapPinOff size={28} />}
          title={error ? t("common.load_error") : t("plan_results.no_stops")}
          actionLabel={!error && hasNeeds ? t("plan_results.search_without_needs") : t("plan_results.replan")}
          onAction={!error && hasNeeds ? searchWithoutNeeds : () => router.replace(`/${locale}/plan`)}
        />
      </div>
    );
  }

  const lastStop  = plan.stops.at(-1)!;
  const endMin    = lastStop.startMin + lastStop.durationMin;
  const totalH    = Math.floor(endMin / 60);
  const totalM    = endMin % 60;
  const totalHStr = t("navigation.duration_hm", { h: totalH, m: totalM });
  const visitTotal  = plan.stops.reduce((sum, s) => sum + s.durationMin, 0);
  const travelTotal = endMin - visitTotal;

  return (
    <div className="min-h-screen pb-40 bg-surface">

      {/* Header */}
      <div className="border-b border-line bg-surface-2 px-5 pb-5 pt-safe">
        <div className="mb-4 flex items-center gap-3 pt-4">
          <IconButton variant="ghost" aria-label={t("plan_results.back_to_plan")} onClick={adjust}>
            <ArrowLeft size={18} />
          </IconButton>
          <div>
            <p className="text-caption font-bold uppercase tracking-widest text-primary">
              {t("plan_results.eyebrow")}
            </p>
            <h1 className="text-title leading-tight text-ink">
              {t("plan_results.stops_selected", { count: plan.stops.length })}
            </h1>
          </div>
          <IconButton
            variant="surface"
            className="ml-auto"
            aria-label={saved ? t("common.saved") : t("common.save")}
            aria-pressed={saved}
            onClick={savePlan}
          >
            {saved ? <BookmarkCheck size={20} className="text-primary" aria-hidden /> : <Bookmark size={20} aria-hidden />}
          </IconButton>
        </div>

        {/* Samenvatting-pills */}
        <div className="flex gap-2 flex-wrap">
          <span
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label bg-surface-3 text-ink-2"
            
          >
            <TransportPill transport={plan.profile.transport} />
            {t(`planner.transport.${plan.profile.transport}`)}
          </span>
          <span
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label bg-surface-3 text-ink-2"
            
          >
            <Clock size={14} />
            {totalHStr}
          </span>
          <span
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label bg-surface-3 text-ink-2"
            
          >
            <MapPin size={14} />
            {t(`planner.group.${plan.profile.group}`)}
          </span>
        </div>
      </div>

      {/* Varianten om uit te kiezen + kaart */}
      <div className="px-5 pt-4">
        {variants.length > 1 && (
          <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label={t("plan_results.variants_label")}>
            {variants.map((v) => (
              <Chip key={v.id} selected={v.plan === plan} onClick={() => chooseVariant(v.id)}>
                {t(`plan_results.variant_${v.id}`)}
                <span className="font-mono opacity-80">
                  {t("plan_results.summary_km", { km: v.plan.distanceKm.toLocaleString(locale) })}
                </span>
              </Chip>
            ))}
          </div>
        )}
        <PlanMap lines={mapLines} stops={mapStops} />
      </div>

      {/* Start-tijd en verdeling reizen / bezoeken */}
      <div className="px-5 pt-5 pb-1">
        <p className="text-label text-ink-3">
          {t("plan_results.timing", { start: formatTime(0), end: formatTime(endMin) })}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-3">
          <span className="flex items-center gap-1">
            <TravelIcon transport={plan.profile.transport} />
            {t("plan_results.summary_travel", { time: formatDuration(travelTotal, t) })}
          </span>
          <span className="flex items-center gap-1">
            <MapPin size={12} aria-hidden />
            {t("plan_results.summary_visit", { time: formatDuration(visitTotal, t) })}
          </span>
          {plan.distanceKm > 0 && (
            <span className="flex items-center gap-1">
              <Route size={12} aria-hidden />
              <span className="font-mono">{t("plan_results.summary_km", { km: plan.distanceKm.toLocaleString(locale) })}</span>
            </span>
          )}
        </p>
      </div>

      {/* Uitleg bij de uitkomst */}
      {plan.notices.length > 0 && (
        <div role="note" className="mx-5 mt-4 space-y-2 rounded-2xl border border-line bg-surface-2 p-4">
          {plan.notices.map((n) => (
            <p key={n.key} className="flex gap-2 text-body text-ink-2">
              <Info size={18} className="mt-0.5 flex-shrink-0 text-info" aria-hidden />
              <span>
                {t(`plan_results.notice_${n.key}`, {
                  vibes: (n.vibes ?? []).map((v) => t(VIBE_LABEL[v])).join(", "),
                })}
              </span>
            </p>
          ))}
          {plan.notices.some((n) => n.key === "needs_few") && !saved && (
            <Button variant="secondary" size="sm" onClick={searchWithoutNeeds}>
              {t("plan_results.search_without_needs")}
            </Button>
          )}
        </div>
      )}

      {/* Stops-tijdlijn */}
      <div className="px-5 pt-2 space-y-0">
        {plan.stops.map((stop, idx) => {
          const next     = plan.stops[idx + 1] ?? null;
          const travelMin = next ? next.startMin - (stop.startMin + stop.durationMin) : null;
          const isLast   = idx === plan.stops.length - 1;

          return (
            <div key={stop.id}>
              <div
                className="flex gap-3 p-4 rounded-2xl bg-surface-2 border border-line"
                
              >
                {/* Tijd-kolom */}
                <div className="flex flex-col items-center flex-shrink-0 pt-0.5" style={{ width: 44 }}>
                  <span className="text-caption font-bold tabular-nums text-primary">
                    {formatTime(stop.startMin)}
                  </span>
                  <span className="text-caption mt-0.5 text-ink-3">
                    {stop.durationMin} {t("navigation.minute_short")}
                  </span>
                </div>

                {/* Thumbnail */}
                {stop.image_url ? (
                  <Image
                    src={stop.image_url}
                    loader={unsplashLoader(stop.image_url)}
                    alt={stop.name}
                    width={64}
                    height={64}
                    className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                    <Flower2 size={24} aria-hidden />
                  </div>
                )}

                {/* Inhoud */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-1.5 mb-1.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-caption font-bold text-on-primary ${isLast ? "bg-success" : "bg-primary"}`}
                    >
                      {isLast ? <Check size={12} strokeWidth={3} aria-hidden /> : idx + 1}
                    </span>
                    <button
                      onClick={() => stop.slug && router.push(locationPath(locale, stop.slug))}
                      className="text-left text-label leading-snug text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                    >
                      {stop.name}
                    </button>
                  </div>

                  {/* Bloei, toegang, drukte, fotoscore */}
                  <div className="mb-1.5 flex flex-wrap gap-1 empty:hidden">
                    {isBloomStatus(stop.bloom_status) && <BloomBadge status={stop.bloom_status} />}
                    {stop.category !== "food" && stop.access_type && ACCESS[stop.access_type] && (
                      <Badge tone={ACCESS[stop.access_type].tone}>{t(ACCESS[stop.access_type].key)}</Badge>
                    )}
                    {stop.crowd_score != null && CROWD[stop.crowd_score - 1] && (
                      <Badge tone={CROWD[stop.crowd_score - 1].tone} icon={<Users size={11} aria-hidden />}>
                        {t(CROWD[stop.crowd_score - 1].key)}
                      </Badge>
                    )}
                    {stop.photo_score != null && (
                      <Badge icon={<Camera size={11} aria-hidden />}>
                        <span className="sr-only">{t("location.photo_score")} </span>
                        <span className="font-mono">{stop.photo_score}/5</span>
                      </Badge>
                    )}
                  </div>

                  {/* Redenen */}
                  {stop.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {stop.reasons.map((r, i) => (
                        <Badge key={i} tone="primary">{t(`plan_results.${r}`)}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pauze toegevoegd: nieuwe eindtijd */}
              {current && pauseChoice[current.id]?.added && pauseChoice[current.id]?.index === idx && (
                <p role="status" className="flex items-center gap-2 pt-2 pl-[56px] text-caption font-medium text-ink-2">
                  <Clock size={12} aria-hidden />
                  {t("plan_results.pause_day_ends", { time: formatTime(endMin) })}
                </p>
              )}

              {/* Reisverbinding naar volgende stop */}
              {!isLast && travelMin !== null && (
                <div className="flex items-center gap-2 py-2 pl-[56px]">
                  <div
                    className="w-px h-5 rounded-full bg-line"
                    
                  />
                  <TravelIcon transport={plan.profile.transport} />
                  <span className="text-caption font-medium text-ink-3">
                    {t("plan_results.travel", { min: travelMin })}
                  </span>
                </div>
              )}

              {/* Pauzevoorstel voor kinderen */}
              {pause?.afterIndex === idx && (
                <div role="group" aria-labelledby="pause-title" className="mb-2 rounded-2xl border border-line bg-surface-2 p-4">
                  <p id="pause-title" className="flex items-center gap-2 text-headline text-ink">
                    <Baby size={20} className="text-primary" aria-hidden />
                    {t("plan_results.pause_title")}
                  </p>
                  <p className="mt-0.5 text-caption text-ink-3">{t("plan_results.pause_sub")}</p>
                  <div className="mt-3 flex flex-col gap-2">
                    {pause.options.map((o) => (
                      <Button key={o.kind} variant="secondary" fullWidth className="py-2" onClick={() => addPause(o)}>
                        <span className="flex w-full items-center justify-between gap-3 text-left">
                          <span className="min-w-0">
                            <span className="block">{t(`plan_results.pause_${o.kind}`)}</span>
                            <span className="block truncate text-caption font-medium text-ink-3">{o.location.title}</span>
                          </span>
                          <span className="flex-shrink-0 font-mono text-caption">
                            {t("plan_results.pause_extra", { min: o.extraMin })}
                          </span>
                        </span>
                      </Button>
                    ))}
                    <Button variant="ghost" size="sm" onClick={skipPause}>
                      {t("plan_results.pause_skip")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Knoppen boven de navigatiebalk */}
      <div className="fixed inset-x-0 bottom-nav z-40 border-t border-line bg-surface px-5 py-3">
        <div className="mx-auto flex max-w-[430px] gap-3">
          <Button variant="secondary" size="lg" className="shrink-0" onClick={adjust}>
            {t("plan_results.adjust")}
          </Button>
          <Button size="lg" fullWidth onClick={startRoute} icon={<Play size={16} className="fill-current" aria-hidden />}>
            {t("plan_results.start")}
          </Button>
        </div>
      </div>
    </div>
  );
}
