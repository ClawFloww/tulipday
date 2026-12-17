"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Car, Bike, Footprints, Camera, Users, Clock, ArrowLeft, ChevronRight,
  Mountain, Zap, Map, SlidersHorizontal, Star, WifiOff, Navigation, Lock,
} from "lucide-react";
import { useTranslated } from "@/hooks/useTranslated";
import { supabase } from "@/lib/supabase";
import { Route, RouteType } from "@/lib/types";
import { useT } from "@/lib/i18n-context";
import { formatDuration, formatKm } from "@/lib/routeLabels";
import { distanceM } from "@/lib/geo";
import { routePath } from "@/lib/links";
import { isPremium, refreshPremium, FREE_ROUTE_LIMIT, CAN_BUY_PREMIUM } from "@/lib/premium";
import { unsplashLoader } from "@/lib/unsplash";
import { PhotoCredit } from "@/components/ui/PhotoCredit";
import { PremiumGate } from "@/components/ui/PremiumGate";
import { useWeather } from "@/hooks/useWeather";
import { useUserLocation } from "@/hooks/useUserLocation";
import WeatherCompact from "@/components/weather/WeatherCompact";
import WeatherForecast from "@/components/weather/WeatherForecast";
import WeatherBanner from "@/components/weather/WeatherBanner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";

// ─── Filter state ─────────────────────────────────────────────────────────────

interface FilterState {
  activity:     string;
  distances:    string[];
  difficulty:   string | null;
  audiences:    string[];
  environments: string[];
  themes:       string[];
}

const DEFAULT_FILTERS: FilterState = {
  activity: "all", distances: [], difficulty: null,
  audiences: [], environments: [], themes: [],
};

const ACTIVITY_DEFS = [
  { id: "all",               labelKey: "routes.filter_all",     icon: <Map        size={12} /> },
  { id: "Fietsroute",        labelKey: "routes.filter_cycling", icon: <Bike       size={12} /> },
  { id: "Wandelroute",       labelKey: "routes.filter_walking", icon: <Footprints size={12} /> },
  { id: "Mountainbikeroute", labelKey: "routes.filter_mtb",     icon: <Mountain   size={12} /> },
  { id: "E-Step Route",      labelKey: "routes.filter_estep",   icon: <Zap        size={12} /> },
];

// value = zoals in de routes-tabel, key = vertaalsleutel onder routes.opt
type FilterOption = { value: string; key: string };
type GroupKey = "distances" | "difficulty" | "environments" | "themes" | "audiences";

const FILTER_GROUPS: { group: GroupKey; titleKey: string; options: FilterOption[] }[] = [
  { group: "distances", titleKey: "routes.section_distance", options: [
    { value: "Kort", key: "short" }, { value: "Middellang", key: "medium" },
    { value: "Lang", key: "long" }, { value: "Meerdaagse route", key: "multiday" },
  ] },
  { group: "difficulty", titleKey: "routes.section_difficulty", options: [
    { value: "Makkelijk", key: "easy" }, { value: "Gemiddeld", key: "moderate" },
    { value: "Moeilijk", key: "hard" }, { value: "Zeer uitdagend", key: "very_hard" },
  ] },
  { group: "environments", titleKey: "routes.section_environment", options: [
    { value: "Bloemenvelden", key: "flower_fields" }, { value: "Duinen", key: "dunes" },
    { value: "Strand", key: "beach" }, { value: "Bos", key: "forest" },
    { value: "Polder", key: "polder" }, { value: "Stad", key: "town" },
  ] },
  { group: "themes", titleKey: "routes.section_theme", options: [
    { value: "Bloemen", key: "flowers" }, { value: "Natuur", key: "nature" },
    { value: "Cultuur", key: "culture" }, { value: "Historisch", key: "history" },
    { value: "Culinair", key: "food" }, { value: "Fotogeniek", key: "photogenic" },
  ] },
  { group: "audiences", titleKey: "routes.section_audience", options: [
    { value: "Gezinnen", key: "families" }, { value: "Beginners", key: "beginners" },
    { value: "Sportief", key: "sporty" }, { value: "Senioren", key: "seniors" },
    { value: "Rolstoel/Buggy", key: "wheelchair" },
  ] },
];

function selectedIn(f: FilterState, group: GroupKey): string[] {
  return group === "difficulty" ? (f.difficulty ? [f.difficulty] : []) : f[group];
}

/** Filters met in deze groep alleen `value` gekozen (voor het aantal per optie). */
function withOnly(f: FilterState, group: GroupKey, value: string): FilterState {
  return group === "difficulty" ? { ...f, difficulty: value } : { ...f, [group]: [value] };
}

function toggled(f: FilterState, group: GroupKey, value: string): FilterState {
  if (group === "difficulty") return { ...f, difficulty: f.difficulty === value ? null : value };
  const current = f[group];
  return { ...f, [group]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] };
}

function countSecondary(f: FilterState): number {
  return f.distances.length + (f.difficulty ? 1 : 0) +
    f.audiences.length + f.environments.length + f.themes.length;
}

function matchesFilters(route: Route, f: FilterState): boolean {
  if (f.activity !== "all" && route.activity !== f.activity) return false;
  if (f.distances.length > 0) {
    const dc = route.distance_category ?? [];
    if (!f.distances.some((d) => dc.includes(d))) return false;
  }
  if (f.difficulty && route.difficulty !== f.difficulty) return false;
  if (f.audiences.length > 0) {
    const ta = route.target_audience ?? [];
    if (!f.audiences.some((a) =>
      a === "Sportief" ? ta.some((x) => x.startsWith("Sportieve")) : ta.includes(a)
    )) return false;
  }
  if (f.environments.length > 0) {
    const env = route.environment ?? [];
    if (!f.environments.some((e) => env.includes(e))) return false;
  }
  if (f.themes.length > 0) {
    const th = route.themes ?? [];
    if (!f.themes.some((t) => th.includes(t))) return false;
  }
  return true;
}

const NEARBY_COUNT = 5;

type NearbyRoute = { route: Route; distM: number; locked: boolean };

/** Routes gesorteerd op afstand tot hun startpunt (eerste lijnpunt, [lat, lng]). */
function nearbyRoutes(routes: Route[], lockedIds: Set<string>, lat: number, lng: number): NearbyRoute[] {
  const sorted = routes
    .filter((r) => (r.geometry_points?.length ?? 0) > 1)
    .map((r) => {
      const [sLat, sLng] = r.geometry_points![0];
      return { route: r, distM: distanceM(lat, lng, sLat, sLng), locked: lockedIds.has(r.id) };
    })
    .sort((a, b) => a.distM - b.distM);
  const top = sorted.slice(0, NEARBY_COUNT);
  // Altijd minstens één route die je meteen kunt starten
  const firstOpen = sorted.find((n) => !n.locked);
  if (firstOpen && !top.some((n) => !n.locked)) top.push(firstOpen);
  return top;
}

/** "350 m" of "2,4 km", per taal */
function formatMeters(m: number, locale: string): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: m < 10_000 ? 1 : 0 }).format(m / 1000)} km`;
}

// ─── Card helpers ─────────────────────────────────────────────────────────────

const ROUTE_ICON: Record<string, React.ReactNode> = {
  bike:   <Bike       size={13} />,
  car:    <Car        size={13} />,
  walk:   <Footprints size={13} />,
  photo:  <Camera     size={13} />,
  family: <Users      size={13} />,
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonRouteCard() {
  return (
    <div className="rounded-2xl overflow-hidden shadow-card bg-surface-2">
      <div className="h-52 skeleton-shimmer" />
      <div className="p-4 space-y-3">
        <div className="h-5 skeleton-shimmer rounded w-2/3" />
        <div className="h-4 skeleton-shimmer rounded w-full" />
        <div className="h-4 skeleton-shimmer rounded w-4/5" />
        <div className="flex gap-3 pt-1">
          <div className="h-4 skeleton-shimmer rounded w-16" />
          <div className="h-4 skeleton-shimmer rounded w-16" />
        </div>
      </div>
    </div>
  );
}

// ─── Route card ───────────────────────────────────────────────────────────────

function RouteListCard({ route, onClick }: { route: Route; onClick: () => void }) {
  const { t, locale } = useT();
  const fallback = "/images/route-fallback.jpg";
  const type = route.route_type as RouteType | undefined;
  const [imgError, setImgError] = useState(false);

  return (
    <button
      onClick={onClick}
      className="w-full rounded-2xl overflow-hidden bg-surface-2 shadow-card hover:shadow-card-hover active:scale-[0.99] transition-all duration-200 text-left"
    >
      <div className="relative h-52 overflow-hidden">
        <Image
          src={imgError ? fallback : (route.cover_image_url ?? fallback)}
          loader={unsplashLoader(imgError ? fallback : (route.cover_image_url ?? fallback))}
          alt={route.title ?? "Route"}
          fill
          className="object-cover"
          onError={() => setImgError(true)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

        {type && (
          <div className="absolute top-3 left-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-caption font-bold text-ink shadow-sm">
              {ROUTE_ICON[type]} {t(`route_type.${type}_route`)}
            </span>
          </div>
        )}

        {route.is_featured && (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-caption font-bold text-on-primary shadow-sm">
              <Star size={12} className="fill-current" aria-hidden /> {t("common.featured")}
            </span>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2">
          {route.distance_km != null && (
            <span className="flex items-center gap-1.5 bg-black/40 backdrop-blur-sm text-white text-label px-2.5 py-1 rounded-full">
              {type ? ROUTE_ICON[type] : <Bike size={12} />} {formatKm(route.distance_km, locale)}
            </span>
          )}
          {route.duration_minutes != null && (
            <span className="flex items-center gap-1.5 bg-black/40 backdrop-blur-sm text-white text-label px-2.5 py-1 rounded-full">
              <Clock size={12} /> {formatDuration(route.duration_minutes, t)}
            </span>
          )}
        </div>
      </div>

      <div className="p-4">
        <h3 className="text-headline leading-snug mb-1.5 text-ink"
            >{route.title}</h3>
        {route.description && (
          <p className="text-body leading-relaxed line-clamp-2 mb-3 text-ink-2"
             >{route.description}</p>
        )}
        {route.cover_image_url && !imgError && route.image_credit_name && route.image_credit_url && (
          <PhotoCredit name={route.image_credit_name} url={route.image_credit_url} linked={false} className="-mt-2 mb-3" />
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {route.distance_km != null && (
              <span className="rounded-full bg-surface-3 px-2.5 py-1 font-mono text-caption font-semibold text-ink-2">
                {formatKm(route.distance_km, locale)}
              </span>
            )}
            {route.duration_minutes != null && (
              <span className="flex items-center gap-1 text-label bg-surface-3 px-2.5 py-1 rounded-full text-ink-2"
                    >
                <Clock size={11} /> {formatDuration(route.duration_minutes, t)}
              </span>
            )}
          </div>
          <span className="flex items-center gap-1 text-label text-primary">
            {t("routes.view_route")} <ChevronRight size={14} />
          </span>
        </div>
      </div>
    </button>
  );
}

// ─── Filter sheet ─────────────────────────────────────────────────────────────

function FilterSheet({ open, routes, filters, filteredCount, onClose, onChange }: {
  open: boolean;
  routes: Route[];
  filters: FilterState;
  filteredCount: number;
  onClose: () => void;
  onChange: (f: FilterState) => void;
}) {
  const { t } = useT();
  const hasActive = countSecondary(filters) > 0;

  return (
    <BottomSheet open={open} onClose={onClose} title={t("routes.filters")} showClose>
      {FILTER_GROUPS.map(({ group, titleKey, options }) => {
        const selected = selectedIn(filters, group);
        return (
          <section key={group} className="mb-5">
            <h3 className="text-label font-bold text-ink mb-2.5">{t(titleKey)}</h3>
            <div className="flex flex-wrap gap-2">
              {options.map((opt) => {
                const isSelected = selected.includes(opt.value);
                // Hoeveel routes deze keuze oplevert, gegeven de andere filters
                const count = routes.filter((r) => matchesFilters(r, withOnly(filters, group, opt.value))).length;
                return (
                  <Chip
                    key={opt.value}
                    selected={isSelected}
                    disabled={count === 0 && !isSelected}
                    onClick={() => onChange(toggled(filters, group, opt.value))}
                  >
                    {t(`routes.opt.${opt.key}`)}
                    <span className="font-mono text-caption opacity-70">{count}</span>
                  </Chip>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* -bottom-4/-mb-4: ook de onderpadding van het scrollvlak afdekken */}
      <div className="sticky -bottom-4 -mx-5 -mb-4 px-5 pt-3 pb-4 flex gap-3 bg-surface-2 border-t border-line">
        <Button
          variant="secondary"
          className="whitespace-nowrap flex-shrink-0"
          disabled={!hasActive}
          onClick={() => onChange({ ...DEFAULT_FILTERS, activity: filters.activity })}
        >
          {t("routes.clear_filters")}
        </Button>
        <Button fullWidth onClick={onClose}>
          {t(filteredCount === 1 ? "routes.show_results_one" : "routes.show_results", { count: filteredCount })}
        </Button>
      </div>
    </BottomSheet>
  );
}

// ─── Keuze dichtstbijzijnde routes ────────────────────────────────────────────

function NearbySheet({ items, onClose, onPick }: {
  items: NearbyRoute[] | null;
  onClose: () => void;
  onPick: (item: NearbyRoute) => void;
}) {
  const { t, locale } = useT();
  return (
    <BottomSheet open={items !== null} onClose={onClose} title={t("routes.nearby_title")} showClose>
      <p className="text-body text-ink-2 mb-4">{t("routes.nearby_desc")}</p>
      <ul className="space-y-2">
        {(items ?? []).map((item) => {
          const { route, distM, locked } = item;
          const type = route.route_type as RouteType | undefined;
          return (
            <li key={route.id}>
              <button
                onClick={() => onPick(item)}
                className="w-full min-h-touch flex items-center gap-3 rounded-2xl bg-surface-3 px-4 py-3 text-left active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${locked ? "bg-surface-2 text-ink-3" : "bg-primary-subtle text-primary"}`}>
                  {type ? ROUTE_ICON[type] : <Bike size={13} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-label font-bold truncate ${locked ? "text-ink-2" : "text-ink"}`}>{route.title}</span>
                  <span className="block text-caption text-ink-3">
                    {t("routes.nearby_start_at", { distance: formatMeters(distM, locale) })}
                    {route.distance_km != null && <> · <span className="font-mono">{formatKm(route.distance_km, locale)}</span></>}
                    {route.duration_minutes != null && <> · {formatDuration(route.duration_minutes, t)}</>}
                  </span>
                </span>
                {locked ? (
                  <span className="flex flex-shrink-0 items-center gap-1 text-caption font-semibold text-ink-3">
                    <Lock size={14} aria-hidden /> {t("routes.nearby_locked")}
                  </span>
                ) : (
                  <Navigation size={18} className="flex-shrink-0 text-primary" aria-hidden />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RoutesPage() {
  const router   = useRouter();
  const { t, locale } = useT();
  const location = useUserLocation();
  const weather  = useWeather(location.coords);

  const [routes,    setRoutes]    = useState<Route[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [failed,    setFailed]    = useState(false);
  const [premium,   setPremium]   = useState(true);
  const [filters,   setFilters]   = useState<FilterState>(DEFAULT_FILTERS);
  const [showSheet, setShowSheet] = useState(false);
  const [locating,  setLocating]  = useState(false);
  const [nearby,    setNearby]    = useState<NearbyRoute[] | null>(null);

  useEffect(() => { setPremium(isPremium()); refreshPremium().then(setPremium); }, []);

  const loadRoutes = useCallback(() => {
    setLoading(true);
    setFailed(false);
    supabase.from("routes").select("*").eq("is_active", true)
      .order("is_featured", { ascending: false })
      .then(({ data, error }) => {
        if (error) setFailed(true);
        else setRoutes(data ?? []);
        setLoading(false);
      });
  }, []);

  useEffect(() => { loadRoutes(); }, [loadRoutes]);

  const translate = useTranslated("route", routes.map((r) => r.id));

  const filtered       = routes.filter((r) => matchesFilters(r, filters));
  const secondaryCount = countSecondary(filters);
  // Zonder pas: de vrije routes, plus (alleen op de website) de rest met een slot.
  // In de app geen slot of kooproute (zie CAN_BUY_PREMIUM).
  const startable       = premium || CAN_BUY_PREMIUM ? filtered : filtered.slice(0, FREE_ROUTE_LIMIT);
  const lockedIds       = new Set(premium ? [] : filtered.slice(FREE_ROUTE_LIMIT).map((r) => r.id));
  const canStartNearest = startable.some((r) => (r.geometry_points?.length ?? 0) > 1);

  function startNearest() {
    if (locating) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error(t("routes.nearest_no_location"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const list = nearbyRoutes(startable, lockedIds, pos.coords.latitude, pos.coords.longitude);
        setLocating(false);
        if (list.length === 0) { toast.error(t("routes.nearest_none")); return; }
        setNearby(list);
      },
      () => {
        setLocating(false);
        toast.error(t("routes.nearest_no_location"));
      },
      { timeout: 10_000, maximumAge: 60_000, enableHighAccuracy: false },
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-28">

      <div className="bg-surface-2 px-5 pt-12 pb-4 border-b border-line">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <button
            onClick={() => router.push(`/${locale}/home`)}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-colors flex-shrink-0 tap-scale bg-surface-3 text-ink-2"
            
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="font-display text-title text-ink leading-tight">
              {t("routes.title")}
            </h1>
            <p className="text-label font-normal text-ink-3">
              {loading
                ? t("common.loading")
                : t(filtered.length === 1 ? "routes.count_one" : "routes.count", { count: filtered.length })}
            </p>
          </div>
        </div>

        <WeatherCompact current={weather.current} locationLabel={location.locationLabel} />

        {/* Activiteit pills + filters-knop */}
        <div className="flex items-center gap-2 pt-3 pb-0.5">
          <div className="flex gap-2 overflow-x-auto scrollbar-hide flex-1">
            {ACTIVITY_DEFS.map((a) => {
              const isActive = filters.activity === a.id;
              const count = routes.filter((r) =>
                matchesFilters(r, { ...filters, activity: a.id })
              ).length;
              return (
                <button
                  key={a.id}
                  onClick={() => setFilters((f) => ({ ...f, activity: a.id }))}
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-label
                              border transition-all duration-200 active:scale-95
                              ${isActive ? "bg-primary border-primary text-on-primary shadow-sm" : "border-line"}`}
                  style={!isActive ? { backgroundColor: "var(--color-surface-2)", color: "var(--color-text-2)" } : {}}
                >
                  {a.icon} {t(a.labelKey)}
                  {!loading && count > 0 && (
                    <span
                      className={`text-caption font-bold px-1.5 py-0.5 rounded-full leading-none
                                   ${isActive ? "bg-white/25 text-on-primary" : ""}`}
                      style={!isActive ? { backgroundColor: "var(--color-surface-3)", color: "var(--color-text-3)" } : {}}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Filters knop */}
          <button
            onClick={() => setShowSheet(true)}
            aria-label={t("routes.open_filters")}
            className={`relative flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-label
                        border transition-all duration-200 active:scale-95
                        ${secondaryCount > 0
                          ? "bg-primary-subtle border-tulip-300 text-primary"
                          : "border-line"}`}
            style={secondaryCount === 0 ? { backgroundColor: "var(--color-surface-2)", color: "var(--color-text-2)" } : {}}
          >
            <SlidersHorizontal size={13} />
            {secondaryCount > 0 && (
              <span
                className="absolute flex items-center justify-center bg-primary text-on-primary font-extrabold rounded-full"
                style={{ top: "-6px", right: "-6px", width: "18px", height: "18px", fontSize: "9px", lineHeight: 1 }}
              >
                {secondaryCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Weerbanner */}
      <WeatherBanner current={weather.current} scoreThreshold={40} />

      {/* Route lijst */}
      <div className="px-4 pt-5 space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <SkeletonRouteCard key={i} />)
        ) : failed ? (
          <EmptyState tone="error" icon={<WifiOff size={28} />} title={t("common.error_title")}
                      description={t("common.load_error")} actionLabel={t("common.retry")} onAction={loadRoutes} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Bike size={28} />} title={t("routes.no_routes_title")}
                      description={t("routes.no_routes_desc")} actionLabel={t("routes.show_all")}
                      onAction={() => setFilters(DEFAULT_FILTERS)} />
        ) : (
          <>
            {canStartNearest && (
              <Button fullWidth size="lg" loading={locating} icon={<Navigation size={18} />} onClick={startNearest}>
                {t("routes.start_nearest")}
              </Button>
            )}
            {filtered.slice(0, FREE_ROUTE_LIMIT).map((route) => (
              <RouteListCard key={route.id} route={translate(route)} onClick={() => router.push(routePath(locale, route.slug))} />
            ))}
            {filtered.length > FREE_ROUTE_LIMIT && (
              <PremiumGate>
                <div className="space-y-4">
                  {filtered.slice(FREE_ROUTE_LIMIT).map((route) => (
                    <RouteListCard key={route.id} route={translate(route)} onClick={premium ? () => router.push(routePath(locale, route.slug)) : () => {}} />
                  ))}
                </div>
              </PremiumGate>
            )}
          </>
        )}
      </div>

      {/* 7-daagse voorspelling */}
      {weather.daily.length > 0 && (
        <div className="pt-6 pb-4">
          <WeatherForecast daily={weather.daily} />
        </div>
      )}

      <NearbySheet
        items={nearby}
        onClose={() => setNearby(null)}
        onPick={({ route, locked }) => router.push(locked
          ? `/${locale}/premium?pass=day`
          : `/${locale}/navigate?slug=${route.slug}`)}
      />

      <FilterSheet
        open={showSheet}
        routes={routes}
        filters={filters}
        filteredCount={filtered.length}
        onClose={() => setShowSheet(false)}
        onChange={setFilters}
      />
    </div>
  );
}
