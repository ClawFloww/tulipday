"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Image from "next/image";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, Bike, CalendarClock, ChevronRight, ExternalLink, Flower2, Loader2, MapPin, Search, SearchX, X } from "lucide-react";
import { track } from "@/lib/analytics";
import { trackPartnerEvent } from "@/lib/tracking/partnerEvents";
import { premiumFirst } from "@/lib/partnerPackages";
import { usePartnerListings } from "@/lib/partnerListings";
import { isBloomSeason } from "@/lib/bloomStatus";
import { useT } from "@/lib/i18n-context";
import { locationPath, routePath } from "@/lib/links";
import { isCurrentlyOpen } from "@/lib/openingHours";
import { distanceM } from "@/lib/geo";
import { SKELETON_CARD_COUNT, SKELETON_ROUTE_COUNT } from "@/lib/constants";
import { isPremium, refreshPremium, FREE_LOCATION_LIMIT } from "@/lib/premium";
import { useWeather } from "@/hooks/useWeather";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useHomeData } from "@/hooks/useHomeData";
import { useLocationStatuses } from "@/hooks/useLocationStatuses";
import WeatherCard from "@/components/weather/WeatherCard";
import WeatherBanner from "@/components/weather/WeatherBanner";
import LocationPermissionCard from "@/components/weather/LocationPermissionCard";
import { CorsoLiveBanner } from "@/components/corso/CorsoLiveBanner";
import { AppTour, TOUR_KEY } from "@/components/ui/AppTour";
import { Badge } from "@/components/ui/Badge";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { LocationCard } from "@/components/ui/LocationCard";
import { FlowerScanSheet } from "@/components/scan/FlowerScanSheet";
import { ScanFlowerIcon } from "@/components/scan/ScanFlowerIcon";
import { ScanHint, markScanHintDone } from "@/components/scan/ScanHint";
import { PremiumPromoBanner } from "@/components/ui/PremiumPromoBanner";
import { RouteCard } from "@/components/ui/RouteCard";
import type { Location } from "@/lib/types";

// Vertaalsleutels voor de titel van de routesectie (planner-voorkeuren)
const TRANSPORT_KEY: Record<string, string> = {
  bike: "home.transport_bike", car: "home.transport_car", walking: "home.transport_walking",
};
const TIME_KEY: Record<string, string> = {
  short: "home.time_short", half_day: "home.time_half_day", full_day: "home.time_full_day",
};

// Dagen tot 1 februari: daar begint het bloeiseizoen (zelfde regel als isBloomSeason)
function daysUntilSeason(now: Date): number {
  const year  = now.getMonth() >= 1 ? now.getFullYear() + 1 : now.getFullYear();
  const start = new Date(year, 1, 1);
  return Math.max(1, Math.ceil((start.getTime() - now.getTime()) / 86_400_000));
}

const SEARCH_INPUT_CLASS =
  "w-full min-h-[48px] pl-10 pr-10 rounded-xl text-body text-ink bg-surface-3 border border-transparent " +
  "placeholder:text-ink-3 focus:outline-none focus:border-primary transition-colors duration-fast";

// ── Alles-zien overlay ────────────────────────────────────────────────────────

type Coords = { lat: number; lng: number };

function distanceToLocation(from: Coords, loc: Location): number | null {
  if (loc.latitude == null || loc.longitude == null) return null;
  return distanceM(from.lat, from.lng, loc.latitude, loc.longitude);
}

function formatDistance(m: number, locale: string): string {
  const km = m >= 1000;
  return new Intl.NumberFormat(locale, {
    style: "unit", unit: km ? "kilometer" : "meter", unitDisplay: "short",
    maximumFractionDigits: km ? 1 : 0,
  }).format(km ? m / 1000 : Math.round(m / 10) * 10);
}

function SeeAllSheet({
  open,
  title,
  locations,
  locale,
  coords,
  showPartnerInfo = false,
  onClose,
  onNavigate,
  onWebsite,
}: {
  open:       boolean;
  title:      string;
  locations:  Location[];
  locale:     string;
  /** Echte positie van de gebruiker: lijst op afstand en afstand per rij */
  coords?:    Coords | null;
  /** Openingsstatus en websiteknop (horeca, fietsverhuur) */
  showPartnerInfo?: boolean;
  onClose:    () => void;
  onNavigate: (loc: Location, index: number) => void;
  onWebsite?: (loc: Location) => void;
}) {
  const { t } = useT();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matching = q
    ? locations.filter((l) => l.title.toLowerCase().includes(q) || l.address?.toLowerCase().includes(q))
    : locations;
  const listings = usePartnerListings();
  const byDistance = coords
    ? [...matching].sort((a, b) => (distanceToLocation(coords, a) ?? Infinity) - (distanceToLocation(coords, b) ?? Infinity))
    : matching;
  // Horeca en fietsverhuur: Premium-partners bovenaan in hun categorie
  const filtered = showPartnerInfo ? premiumFirst(byDistance, (id) => listings.get(id)?.tier) : byDistance;

  return (
    <BottomSheet open={open} onClose={onClose} size="full" showClose
                 title={<>{title} <span className="text-label font-normal text-ink-3">· {t("home.locations_count", { count: locations.length })}</span></>}>
      <div className="sticky top-0 z-10 -mx-5 px-5 pb-3 bg-surface-2">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                 placeholder={t("common.search_short")} aria-label={t("common.search_short")}
                 className={SEARCH_INPUT_CLASS} />
        </div>
      </div>

      {filtered.length === 0 ? (
        q
          ? <EmptyState icon={<SearchX size={28} />} title={t("home.no_results", { query })} description={t("home.no_results_hint")} />
          : <EmptyState icon={<Flower2 size={28} />} title={t("home.nothing_found")} />
      ) : (
        <ul className="space-y-2">
          {filtered.map((loc, index) => {
            const dist   = coords ? distanceToLocation(coords, loc) : null;
            const isOpen = showPartnerInfo ? isCurrentlyOpen(loc.opening_hours) : null;
            return (
            <li key={loc.id} className="flex items-center gap-2">
              <button onClick={() => onNavigate(loc, index)}
                className="flex-1 min-w-0 flex items-center gap-3 p-2.5 rounded-2xl text-left bg-surface border border-line
                           active:scale-[0.98] transition-transform duration-fast
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                {loc.image_url ? (
                  <Image src={loc.image_url} alt="" width={56} height={56} className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary-subtle text-primary">
                    <Flower2 size={22} aria-hidden />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-body font-bold truncate text-ink">{loc.title}</p>
                  {loc.address && <p className="text-caption truncate mt-0.5 text-ink-3">{loc.address}</p>}
                  {(dist != null || isOpen != null) && (
                    <div className="flex items-center gap-2 mt-1">
                      {isOpen != null && <Badge tone={isOpen ? "success" : "danger"}>{t(isOpen ? "map.open_now" : "map.closed_now")}</Badge>}
                      {dist != null && <span className="text-caption font-mono text-ink-2">{formatDistance(dist, locale)}</span>}
                    </div>
                  )}
                  {loc.bloom_status && <div className="mt-1"><BloomBadge status={loc.bloom_status} /></div>}
                </div>
                <ChevronRight size={18} className="text-ink-3 flex-shrink-0" aria-hidden />
              </button>
              {showPartnerInfo && loc.website_url && (
                <a href={loc.website_url} target="_blank" rel="noopener noreferrer"
                   onClick={() => onWebsite?.(loc)}
                   aria-label={`${t("location.visit_website")}: ${loc.title}`}
                   className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm
                              active:scale-[0.92] transition-transform duration-fast
                              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
                  <ExternalLink size={18} aria-hidden />
                </a>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </BottomSheet>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function Section({ title, children, onSeeAll }: { title: string; children: React.ReactNode; onSeeAll?: () => void }) {
  const { t } = useT();
  return (
    <section className="mb-8">
      <div className="flex items-center justify-between px-5 mb-2">
        <h2 className="text-headline text-ink">{title}</h2>
        {onSeeAll && (
          <button onClick={onSeeAll}
                  className="flex items-center gap-0.5 min-h-touch -mr-2 px-2 text-label text-primary rounded-lg
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {t("common.see_all")} <ChevronRight size={15} aria-hidden />
          </button>
        )}
      </div>
      {/* Horizontaal scrollen met snap, zoals native carrousels */}
      <div className="flex gap-3 overflow-x-auto scrollbar-hide px-5 pb-2 snap-x snap-mandatory scroll-px-5 [&>*]:snap-start">{children}</div>
    </section>
  );
}

function SeasonCard() {
  const { t } = useT();
  const days  = daysUntilSeason(new Date());
  return (
    <div className="mx-5 mb-6 p-4 rounded-2xl flex items-start gap-3 bg-primary-subtle border border-line">
      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
        <CalendarClock size={22} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-headline text-ink">{t(days === 1 ? "home.season_countdown_one" : "home.season_countdown", { count: days })}</p>
        <p className="text-caption text-ink-2 mt-0.5">{t("home.season_body")}</p>
      </div>
    </div>
  );
}

function SkeletonCard({ wide = false }: { wide?: boolean }) {
  return (
    <div className={`flex-shrink-0 ${wide ? "w-56" : "w-48"} rounded-2xl overflow-hidden shadow-card bg-surface-2`} aria-hidden>
      <div className="h-[200px] skeleton-shimmer" />
      <div className="p-3 space-y-2">
        <div className="h-2.5 skeleton-shimmer rounded w-1/2" />
        <div className="h-4 skeleton-shimmer rounded w-3/4" />
        <div className="h-2.5 skeleton-shimmer rounded w-2/3" />
      </div>
    </div>
  );
}

function EmptyRow({ children }: { children: React.ReactNode }) {
  return <p className="text-body text-ink-3 py-6">{children}</p>;
}

type SeeAllData = { title: string; locations: Location[]; kind?: "food" | "bike_rental" };

export default function HomePage() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? "nl";
  const { t }  = useT();

  const [search,           setSearch]           = useState("");
  const [debouncedSearch,  setDebouncedSearch]  = useState("");
  const [premium,          setPremium]          = useState(true);
  const [showLocationCard, setShowLocationCard] = useState(false);
  const [seeAll,           setSeeAllData]       = useState<SeeAllData | null>(null);
  const [seeAllOpen,       setSeeAllOpen]       = useState(false);
  const [showTour,         setShowTour]         = useState(false);
  const [scanOpen,         setScanOpen]         = useState(false);

  // Locatiebepaling met GPS-fallback naar Lisse
  const location = useUserLocation();
  // Weerdata op basis van gebruikerslocatie
  const weather  = useWeather(location.coords);

  // Data-fetching, filtering en near-me logica
  const {
    bestBlooms, recommended, recommendedRoutes, photoSpots, horeca: horecaRaw, bikeRentals,
    prefs, loading, error, reload, searchResults, nearMeLoading, userCoords, handleNearMe,
  } = useHomeData({ searchQuery: debouncedSearch });
  const partnerListings = usePartnerListings();
  const horeca = useMemo(() => premiumFirst(horecaRaw, (id) => partnerListings.get(id)?.tier), [horecaRaw, partnerListings]);

  // Partner-statussen voor alle locaties die op deze pagina worden getoond.
  // Eén batch-fetch i.p.v. N+1 per card.
  const allLocationIds = [
    ...(searchResults ?? []).map((l) => l.id),
    ...bestBlooms.map((l) => l.id),
    ...recommended.map((l) => l.id),
    ...photoSpots.map((l) => l.id),
    ...horeca.map((l) => l.id),
  ];
  const partnerStatuses = useLocationStatuses(allLocationIds);

  useEffect(() => { setPremium(isPremium()); refreshPremium().then(setPremium); }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reset_tour") === "1") {
      localStorage.removeItem(TOUR_KEY);
    }
    if (!localStorage.getItem(TOUR_KEY)) setShowTour(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  // Echte positie (GPS of "Bij mij"); de Lisse-terugval telt niet als afstand
  const nearCoords = userCoords
    ? { lat: userCoords.lat, lng: userCoords.lon }
    : location.isUsingGPS ? location.coords : null;

  function openSeeAll(data: SeeAllData) {
    setSeeAllData(data);
    setSeeAllOpen(true);
  }

  const inSeason = isBloomSeason();
  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? "greeting_morning" : hour < 18 ? "greeting_afternoon" : "greeting_evening";

  return (
    <div className="min-h-screen bg-surface pb-safe-nav">
      {showTour && <AppTour onDone={() => setShowTour(false)} />}

      {/* Header */}
      <header className="bg-surface-2 px-5 pt-safe pb-5 border-b border-line">
        <div className="flex items-end justify-between gap-3 pt-6 mb-1">
          <div>
            <p className="text-caption text-ink-3 mb-2">{t(`home.${greetingKey}`)}</p>
            {/* logo.png heeft veel transparante rand: toon alleen het beeldmerk + woordmerk (gloed mag uitlopen) */}
            <div className="relative h-[57px] w-[184px]">
              <Image src="/logo.png" alt="TulipDay" width={334} height={223} priority
                     className="pointer-events-none absolute left-[-68px] top-[-78px] w-[334px] max-w-none h-auto" />
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Button variant="primary" size="sm" className="whitespace-nowrap rounded-full shadow-md" icon={<Bike size={18} aria-hidden />}
                    onClick={() => {
                      track("bike_rental_open", { count: bikeRentals.length, has_location: !!nearCoords });
                      openSeeAll({ title: t("home.bike_rental_title"), locations: bikeRentals, kind: "bike_rental" });
                    }}>
              {t("home.bike_rental")}
            </Button>
            {userCoords && <span className="text-caption font-bold text-primary bg-primary-subtle px-2.5 py-1 rounded-full">{t("home.near_me_active")}</span>}
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("home.search_placeholder")}
              aria-label={t("home.search_placeholder")}
              enterKeyHint="search"
              className={SEARCH_INPUT_CLASS}
            />
            {search && (
              <button onClick={() => setSearch("")} aria-label={t("common.close")}
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center rounded-full text-ink-3">
                <X size={16} />
              </button>
            )}
          </div>
          <div className="relative">
            <IconButton aria-label={t("scan.open")} onClick={() => { markScanHintDone(); setScanOpen(true); }}
                        className="!h-12 !w-12 !rounded-xl text-primary">
              <ScanFlowerIcon size={22} />
            </IconButton>
            <ScanHint side="below" hidden={showTour || scanOpen} onOpen={() => setScanOpen(true)} />
          </div>
          <IconButton variant="primary" aria-label={t("home.near_me")} onClick={handleNearMe}
                      className="!h-12 !w-12 !rounded-xl">
            {nearMeLoading ? <Loader2 size={18} className="animate-spin" /> : <MapPin size={18} />}
          </IconButton>
        </div>
      </header>

      <FlowerScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />

      {/* Foutmelding */}
      {error && (
        <div role="alert" className="mx-5 mt-4 px-4 py-3 rounded-xl flex items-start gap-2.5 bg-surface-2 border border-line text-label text-ink-2">
          <AlertTriangle size={16} className="text-warning flex-shrink-0 mt-0.5" aria-hidden />
          <div className="flex-1">
            <p>{t("common.load_error")}</p>
            <Button size="sm" variant="secondary" onClick={reload} className="mt-2">{t("common.retry")}</Button>
          </div>
        </div>
      )}

      {/* Search results */}
      {searchResults && (
        <div className="px-5 pt-6">
          <p className="text-caption font-bold text-ink-3 uppercase tracking-widest mb-3">
            {t(searchResults.length === 1 ? "home.search_count" : "home.search_count_plural", {
              count: searchResults.length,
              query: debouncedSearch,
            })}
          </p>
          <div className="flex gap-3 flex-wrap">
            {searchResults.length === 0 ? (
              <EmptyState icon={<SearchX size={28} />} title={t("home.no_results", { query: debouncedSearch })}
                          description={t("home.no_results_hint")} className="w-full" />
            ) : (
              searchResults.map((loc) => (
                <LocationCard key={loc.id} location={loc} status={partnerStatuses.get(loc.id)} onClick={() => router.push(locationPath(locale, loc.slug))} />
              ))
            )}
          </div>
        </div>
      )}

      {/* Sections */}
      {!searchResults && (
        <div className="pt-7">

          {/* Locatietoestemming-kaart (eenmalig of bij herinstellen) */}
          <AnimatePresence>
            {(location.permissionStatus === "prompt" || showLocationCard) && (
              <LocationPermissionCard
                onGrant={() => { location.requestGPS(); setShowLocationCard(false); }}
                onDecline={() => { location.useLisse(); setShowLocationCard(false); }}
              />
            )}
          </AnimatePresence>

          {/* Buiten het seizoen: aftellen tot het bollenseizoen */}
          {!inSeason && <SeasonCard />}

          {/* Veldontdekking (swipe) */}
          <div className="px-5 mb-6">
            <button
              type="button"
              onClick={() => router.push(`/${locale}/discover`)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left bg-primary text-on-primary shadow-md
                         active:scale-[0.98] transition-transform duration-fast
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/20">
                <Flower2 size={18} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-bold leading-tight">{t("home.discover_title")}</span>
                <span className="block truncate text-caption leading-snug mt-0.5 opacity-85">{t(inSeason ? "home.discover_body" : "home.discover_body_off")}</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>

          {/* Weerkaart */}
          <div className="mb-6">
            <div onClick={() => router.push(`/${locale}/weather`)} className="cursor-pointer">
              <WeatherCard
                current={weather.current}
                isLoading={weather.isLoading}
                error={weather.error}
                lastUpdated={weather.lastUpdated}
                onRefresh={weather.refresh}
                isUsingGPS={location.isUsingGPS}
                onLocationClick={() => setShowLocationCard(true)}
              />
            </div>
            <WeatherBanner current={weather.current} />
          </div>

          {/* Bloemencorso live banner */}
          <CorsoLiveBanner />

          {/* Premium promo — alleen zichtbaar voor niet-premium gebruikers */}
          <PremiumPromoBanner locale={locale} />

          {inSeason && <Section
            title={t("home.best_blooms")}
            onSeeAll={() => openSeeAll({ title: t("home.best_blooms"), locations: bestBlooms })}
          >
            {loading
              ? Array.from({ length: SKELETON_CARD_COUNT }).map((_, i) => <SkeletonCard key={i} />)
              : bestBlooms.length === 0
              ? <EmptyRow>{t("home.no_peak_blooms")}</EmptyRow>
              : (premium ? bestBlooms : bestBlooms.slice(0, FREE_LOCATION_LIMIT)).map((loc) => (
                  <LocationCard key={loc.id} location={loc} status={partnerStatuses.get(loc.id)} onClick={() => router.push(locationPath(locale, loc.slug))} />
                ))}
          </Section>}

          <Section
            title={t(prefs ? "home.recommended" : "home.explore")}
            onSeeAll={() => openSeeAll({ title: t(prefs ? "home.recommended" : "home.explore"), locations: recommended })}
          >
            {loading
              ? Array.from({ length: SKELETON_CARD_COUNT }).map((_, i) => <SkeletonCard key={i} />)
              : recommended.length === 0
              ? <EmptyRow>{t("home.nothing_found")}</EmptyRow>
              : (premium ? recommended : recommended.slice(0, FREE_LOCATION_LIMIT)).map((loc) => (
                  <LocationCard key={loc.id} location={loc} status={partnerStatuses.get(loc.id)} onClick={() => router.push(locationPath(locale, loc.slug))} />
                ))}
          </Section>

          <Section
            title={prefs && TRANSPORT_KEY[prefs.transport]
              ? [t(TRANSPORT_KEY[prefs.transport]), TIME_KEY[prefs.time] ? t(TIME_KEY[prefs.time]) : null].filter(Boolean).join(" · ")
              : t("home.popular_routes")}
            onSeeAll={() => router.push(`/${locale}/routes`)}
          >
            {loading
              ? Array.from({ length: SKELETON_ROUTE_COUNT }).map((_, i) => <SkeletonCard key={i} wide />)
              : recommendedRoutes.length === 0
              ? <EmptyRow>{t("home.no_routes")}</EmptyRow>
              : recommendedRoutes.map((route) => (
                  <RouteCard key={route.id} route={route} onClick={() => router.push(routePath(locale, route.slug))} />
                ))}
          </Section>

          <Section
            title={t("home.horeca_section")}
            onSeeAll={() => openSeeAll({ title: t("home.horeca_section"), locations: horeca, kind: "food" })}
          >
            {loading
              ? Array.from({ length: SKELETON_CARD_COUNT }).map((_, i) => <SkeletonCard key={i} />)
              : horeca.length === 0
              ? <EmptyRow>{t("home.no_horeca")}</EmptyRow>
              : (premium ? horeca : horeca.slice(0, FREE_LOCATION_LIMIT)).map((loc) => (
                  <LocationCard key={loc.id} location={loc} status={partnerStatuses.get(loc.id)} onClick={() => router.push(locationPath(locale, loc.slug))} />
                ))}
          </Section>

          <Section
            title={t("home.photo_spots_section")}
            onSeeAll={() => openSeeAll({ title: t("home.photo_spots_section"), locations: photoSpots })}
          >
            {loading
              ? Array.from({ length: SKELETON_CARD_COUNT }).map((_, i) => <SkeletonCard key={i} />)
              : photoSpots.length === 0
              ? <EmptyRow>{t("home.no_photo_spots")}</EmptyRow>
              : (premium ? photoSpots : photoSpots.slice(0, FREE_LOCATION_LIMIT)).map((loc) => (
                  <LocationCard key={loc.id} location={loc} status={partnerStatuses.get(loc.id)} onClick={() => router.push(locationPath(locale, loc.slug))} />
                ))}
          </Section>

        </div>
      )}

      {/* Alles-zien sheet — blijft gemount zodat de sluitanimatie kan afspelen */}
      <SeeAllSheet
        open={seeAllOpen}
        title={seeAll?.title ?? ""}
        locations={seeAll?.kind === "bike_rental" ? bikeRentals : seeAll?.kind === "food" ? horeca : seeAll?.locations ?? []}
        locale={locale}
        coords={seeAll?.kind ? nearCoords : null}
        showPartnerInfo={!!seeAll?.kind}
        onClose={() => setSeeAllOpen(false)}
        onNavigate={(loc, index) => {
          if (seeAll?.kind === "bike_rental") {
            track("bike_rental_click", { location_id: loc.id, slug: loc.slug, rank: index + 1 });
          }
          setSeeAllOpen(false);
          router.push(locationPath(locale, loc.slug));
        }}
        onWebsite={(loc) => {
          track("website_click", { location_id: loc.id, category: loc.category, source: "home_list" });
          trackPartnerEvent(loc.id, "cta_clicked", { cta: "website", source: "list" });
        }}
      />

    </div>
  );
}
