"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { track } from "@/lib/analytics";
import { currentUserId } from "@/lib/auth";
import { isBloomSeason } from "@/lib/bloomStatus";
import { distanceM } from "@/lib/geo";
import { buildHomeFeed, isInBloom, type FeedCategory, type FeedFilter } from "@/lib/homeFeed";
import { useT } from "@/lib/i18n-context";
import { locationPath } from "@/lib/links";
import { usePartnerListings } from "@/lib/partnerListings";
import { isPremium, refreshPremium, FREE_LOCATION_LIMIT } from "@/lib/premium";
import { supabase } from "@/lib/supabase";
import { DEFAULT_VILLAGE, VILLAGES, isVillageId, nearestVillage, villageName, type VillageId } from "@/lib/villages";
import { useCollagePhotos } from "@/hooks/useCollagePhotos";
import { useHomeData } from "@/hooks/useHomeData";
import { useLocationStatuses } from "@/hooks/useLocationStatuses";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useWeather } from "@/hooks/useWeather";
import { CategoryGrid, type HomeShortcut } from "@/components/home/CategoryGrid";
import { HomeFeed } from "@/components/home/HomeFeed";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeSearchBar } from "@/components/home/HomeSearchBar";
import { PopularHeader } from "@/components/home/PopularHeader";
import { CorsoLiveBanner } from "@/components/corso/CorsoLiveBanner";
import { FlowerScanSheet } from "@/components/scan/FlowerScanSheet";
import { markScanHintDone } from "@/components/scan/ScanHint";
import { AppTour, TOUR_KEY } from "@/components/ui/AppTour";
import { PremiumPromoBanner } from "@/components/ui/PremiumPromoBanner";
import { Skeleton } from "@/components/ui/Skeleton";
import LocationPermissionCard from "@/components/weather/LocationPermissionCard";
import WeatherCompact from "@/components/weather/WeatherCompact";

// Handmatige dorpkeuze geldt voor deze sessie; daarna weer je huidige locatie
const VILLAGE_KEY = "tulipday_home_village";
const ALL_VILLAGES = "all";
// Verder dan dit van elk kerndorp (bijv. thuis in Utrecht): standaard Lisse
const MAX_VILLAGE_DISTANCE_M = 15_000;
const PAGE_SIZE = 10;

const CATEGORY_TITLE: Record<FeedCategory, string> = {
  popular:      "home.popular_title",
  flower_field: "home.cat_fields",
  photo_spot:   "home.cat_photo",
  food:         "home.cat_food",
  attraction:   "home.cat_attraction",
  bike_rental:  "home.cat_bike_rental",
};

function villageFromCoords(coords: { lat: number; lng: number }): VillageId {
  const id = nearestVillage(coords.lat, coords.lng);
  const v  = VILLAGES.find((x) => x.id === id)!;
  return distanceM(coords.lat, coords.lng, v.lat, v.lng) <= MAX_VILLAGE_DISTANCE_M ? id : DEFAULT_VILLAGE;
}

export default function HomePage() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? "nl";
  const { t }  = useT();

  const [search,          setSearch]          = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [premium,         setPremium]         = useState(true);
  const [showTour,        setShowTour]        = useState(false);
  const [scanOpen,        setScanOpen]        = useState(false);
  const [villageOpen,     setVillageOpen]     = useState(false);
  const [category,        setCategory]        = useState<FeedCategory>("popular");
  const [filters,         setFilters]         = useState<FeedFilter[]>([]);
  // undefined = geen handmatige keuze (volg je locatie), null = alle dorpen
  const [manualVillage,   setManualVillage]   = useState<VillageId | null | undefined>(undefined);
  const [visible,         setVisible]         = useState(PAGE_SIZE);
  const [favoritesCount,  setFavoritesCount]  = useState(0);

  const location = useUserLocation();
  const weather  = useWeather(location.coords);
  const { locations, loading, error, reload, searchResults } = useHomeData({ searchQuery: debouncedSearch });
  const listings = usePartnerListings();

  // Dorp: handmatige keuze, anders het kerndorp bij je huidige locatie, anders Lisse
  const gpsVillage = location.isUsingGPS && location.coords ? villageFromCoords(location.coords) : null;
  const village: VillageId | null = manualVillage !== undefined ? manualVillage : gpsVillage ?? DEFAULT_VILLAGE;
  const fromGPS = manualVillage === undefined && gpsVillage !== null;

  useEffect(() => { setPremium(isPremium()); refreshPremium().then(setPremium); }, []);

  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("reset_tour") === "1") localStorage.removeItem(TOUR_KEY);
    if (!localStorage.getItem(TOUR_KEY)) setShowTour(true);

    const stored = sessionStorage.getItem(VILLAGE_KEY);
    if (stored === ALL_VILLAGES) setManualVillage(null);
    else if (isVillageId(stored)) setManualVillage(stored);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  // Aantal opgeslagen items voor de badge op Favorieten (alleen met bestaande sessie)
  useEffect(() => {
    let cancelled = false;
    currentUserId().then(async (userId) => {
      if (!userId) return;
      const { count } = await supabase.from("saved_items")
        .select("id", { count: "exact", head: true }).eq("user_id", userId);
      if (!cancelled && count != null) setFavoritesCount(count);
    });
    return () => { cancelled = true; };
  }, []);

  // Terug naar de eerste pagina bij een andere keuze
  useEffect(() => { setVisible(PAGE_SIZE); }, [category, filters, village, debouncedSearch]);

  const coords = location.isUsingGPS ? location.coords : null;
  const feed = useMemo(
    () => searchResults ?? buildHomeFeed(locations, {
      category, village, filters, coords, tierOf: (id) => listings.get(id)?.tier,
    }),
    [searchResults, locations, category, village, filters, coords, listings],
  );
  const limit = premium ? visible : Math.min(visible, FREE_LOCATION_LIMIT);
  const shown = feed.slice(0, limit);
  const shownIds = shown.map((l) => l.id);
  const photos   = useCollagePhotos(shownIds);
  const statuses = useLocationStatuses(shownIds);

  const inSeason   = isBloomSeason();
  const bloomCount = loading ? null : locations.filter((l) => l.category === "flower_field" && isInBloom(l)).length;

  function chooseVillage(v: VillageId | null) {
    setManualVillage(v);
    sessionStorage.setItem(VILLAGE_KEY, v ?? ALL_VILLAGES);
  }

  function pickMyLocation() {
    setManualVillage(undefined);
    sessionStorage.removeItem(VILLAGE_KEY);
    location.requestGPS();
  }

  function selectCategory(c: FeedCategory) {
    setCategory(c);
    if (c === "bike_rental") track("bike_rental_open", { count: locations.filter((l) => l.category === "bike_rental").length, has_location: !!coords });
  }

  function openShortcut(s: HomeShortcut) {
    const paths: Record<HomeShortcut, string> = {
      favorites: "saved", routes: "routes", discover: "discover", events: "corso", deals: "deals", weather: "weather",
    };
    router.push(`/${locale}/${paths[s]}`);
  }

  function openScan() {
    markScanHintDone();
    setScanOpen(true);
  }

  const clearFilters = filters.length > 0 || village !== null
    ? () => { setFilters([]); chooseVillage(null); }
    : undefined;
  const villageLabel = village ? t("home.near_village", { village: villageName(village) }) : t("home.all_villages");
  const title = searchResults
    ? t(searchResults.length === 1 ? "home.search_count" : "home.search_count_plural", { count: searchResults.length, query: debouncedSearch })
    : t(CATEGORY_TITLE[category]);

  return (
    <div className="min-h-screen bg-surface pb-safe-nav">
      {showTour && <AppTour onDone={() => setShowTour(false)} />}

      <HomeHeader
        inSeason={inSeason}
        bloomCount={bloomCount}
        onScan={openScan}
        hideScanHint={showTour || scanOpen}
        onHelp={() => router.push("/support")}
      />

      <HomeSearchBar
        query={search}
        onQueryChange={setSearch}
        village={village}
        onVillageChange={chooseVillage}
        onUseMyLocation={pickMyLocation}
        fromGPS={fromGPS}
        sheetOpen={villageOpen}
        onSheetOpenChange={setVillageOpen}
      />

      {!searchResults && (
        <CategoryGrid active={category} onSelect={selectCategory} onShortcut={openShortcut} favoritesCount={favoritesCount} />
      )}

      <FlowerScanSheet open={scanOpen} onClose={() => setScanOpen(false)} />

      {/* Compact weer van vandaag; tik voor de weerpagina */}
      {!searchResults && (
        <div className="px-5 mt-6">
          {weather.current ? (
            <button
              type="button"
              onClick={() => router.push(`/${locale}/weather`)}
              aria-label={t("home.weather_open")}
              className="block w-full overflow-hidden rounded-2xl border border-line text-left shadow-sm
                         active:scale-[0.99] transition-transform duration-fast
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <WeatherCompact current={weather.current} locationLabel={location.locationLabel} className="!border-b-0" />
            </button>
          ) : weather.isLoading ? (
            <Skeleton className="h-11 w-full !rounded-2xl" />
          ) : null}
        </div>
      )}

      {!searchResults && (
        <div className="mt-4">
          <AnimatePresence>
            {location.permissionStatus === "prompt" && (
              <LocationPermissionCard
                onGrant={() => location.requestGPS()}
                onDecline={() => location.useLisse()}
              />
            )}
          </AnimatePresence>
          <CorsoLiveBanner />
        </div>
      )}

      {searchResults ? (
        <h2 className="px-5 mt-7 text-caption font-bold uppercase tracking-widest text-ink-3">{title}</h2>
      ) : (
        <PopularHeader
          title={title}
          villageLabel={villageLabel}
          onVillageClick={() => setVillageOpen(true)}
          filters={filters}
          onFiltersChange={setFilters}
          resultCount={feed.length}
          onClear={clearFilters}
        />
      )}

      <HomeFeed
        items={shown}
        total={feed.length}
        loading={loading}
        error={error}
        onRetry={reload}
        query={searchResults ? debouncedSearch : undefined}
        onClearFilters={clearFilters}
        canShowMore={feed.length > shown.length && (premium || shown.length < FREE_LOCATION_LIMIT)}
        onShowMore={() => setVisible((v) => v + PAGE_SIZE)}
        photos={photos}
        statuses={statuses}
        listings={listings}
        coords={coords}
        onOpen={(loc) => router.push(locationPath(locale, loc.slug))}
      />

      {/* Premium promo — alleen voor niet-premium gebruikers, en alleen op het web */}
      <div className="mt-8">
        <PremiumPromoBanner locale={locale} />
      </div>
    </div>
  );
}
