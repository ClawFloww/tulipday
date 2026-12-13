"use client";

// Data-hook voor de homepagina: Supabase fetch, filtering op onboarding-prefs,
// near-me sortering en zoekresultaten.
// Scheidt alle dataverzameling van de UI-staat in home/page.tsx.

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Location, Route, OnboardingPrefs, Category, RouteType } from "@/lib/types";
import { MAX_RECOMMENDED } from "@/lib/constants";
import { distanceKm } from "@/lib/geo";
import { getCachedCoords, setCachedCoords } from "@/lib/geolocation";
import { isHiddenOutsideCorso } from "@/lib/corsoData";

// ── Interne helpers ───────────────────────────────────────────────────────────

const INTENT_TO_CATEGORY: Record<string, Category> = {
  blooming_fields: "flower_field",
  photo_spots:     "photo_spot",
  quiet_route:     "flower_field",
  family_trip:     "attraction",
  flowers_lunch:   "food",
  flowers_beach:   "flower_field",
};

const TRANSPORT_TO_ROUTE_TYPE: Record<string, RouteType> = {
  bike:    "bike",
  car:     "car",
  walking: "walk",
};

const INTENT_TO_ROUTE_TYPE: Partial<Record<string, RouteType>> = {
  photo_spots: "photo",
  family_trip: "family",
  quiet_route: "walk",
};

function getRecommended(all: Location[], prefs: OnboardingPrefs | null): Location[] {
  if (!prefs) return all.slice(0, MAX_RECOMMENDED);
  const targetCategory = INTENT_TO_CATEGORY[prefs.intent];
  const matches = targetCategory ? all.filter((l) => l.category === targetCategory) : all;
  if (prefs.transport === "walking" || prefs.transport === "bike") {
    const accessible = matches.filter((l) => l.access_type === "public_access");
    if (accessible.length > 0) return accessible.slice(0, MAX_RECOMMENDED);
  }
  return matches.slice(0, MAX_RECOMMENDED);
}

function getRecommendedRoutes(all: Route[], prefs: OnboardingPrefs | null): Route[] {
  if (!prefs) return all.filter((r) => r.is_featured).slice(0, 5);

  const byTransport = TRANSPORT_TO_ROUTE_TYPE[prefs.transport];
  const byIntent    = INTENT_TO_ROUTE_TYPE[prefs.intent];
  const wantedTypes = new Set<RouteType>(
    [byTransport, byIntent].filter(Boolean) as RouteType[],
  );

  let filtered = wantedTypes.size > 0
    ? all.filter((r) => r.route_type && wantedTypes.has(r.route_type as RouteType))
    : [...all];

  if (prefs.time === "short") {
    filtered = filtered.filter((r) => !r.duration_minutes || r.duration_minutes <= 90);
  } else if (prefs.time === "half_day") {
    filtered = filtered.filter((r) => !r.duration_minutes || r.duration_minutes <= 240);
  }

  if (filtered.length === 0) filtered = all.filter((r) => r.is_featured);
  if (filtered.length === 0) filtered = all;
  return filtered.slice(0, 5);
}

// ── Hook ──────────────────────────────────────────────────────────────────────

interface UseHomeDataResult {
  /** Alle actieve locaties (feed op de homepagina) */
  locations:         Location[];
  bestBlooms:        Location[];
  recommended:       Location[];
  recommendedRoutes: Route[];
  photoSpots:        Location[];
  horeca:            Location[];
  bikeRentals:       Location[];
  prefs:             OnboardingPrefs | null;
  loading:           boolean;
  error:             boolean;
  /** Opnieuw ophalen na een laadfout. */
  reload:            () => void;
  searchResults:     Location[] | null;
  nearMeLoading:     boolean;
  userCoords:        { lat: number; lon: number } | null;
  handleNearMe:      () => void;
}

export function useHomeData({ searchQuery }: { searchQuery: string }): UseHomeDataResult {
  const [prefs,          setPrefs]          = useState<OnboardingPrefs | null>(null);
  const [allLocations,   setAllLocations]   = useState<Location[]>([]);
  const [allRoutes,      setAllRoutes]      = useState<Route[]>([]);
  const [bestBlooms,     setBestBlooms]     = useState<Location[]>([]);
  const [recommended,    setRecommended]    = useState<Location[]>([]);
  const [photoSpots,     setPhotoSpots]     = useState<Location[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(false);
  const [reloadKey,      setReloadKey]      = useState(0);
  const [userCoords,     setUserCoords]     = useState<{ lat: number; lon: number } | null>(null);
  const [nearMeLoading,  setNearMeLoading]  = useState(false);
  const [picksBySection, setPicksBySection] = useState<Record<string, string[]>>({});

  // Laad onboarding-voorkeur uit localStorage
  useEffect(() => {
    const raw = localStorage.getItem("tulipday_onboarding");
    if (raw) { try { setPrefs(JSON.parse(raw)); } catch {} }
  }, []);

  // Haal locaties, routes en homepage-picks op uit Supabase
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(false);
      const [
        { data: allLocs,  error: locsError },
        { data: routes,   error: routesError },
        { data: rawPicks, error: picksError },
      ] = await Promise.all([
        supabase.from("locations").select("*").eq("is_active", true),
        supabase.from("routes").select("*").eq("is_active", true).order("is_featured", { ascending: false }),
        supabase.from("homepage_picks").select("section_key, location_id").order("sort_order"),
      ]);

      if (locsError || routesError) {
        console.error("Fout bij ophalen data:", locsError ?? routesError);
        setError(true);
        setLoading(false);
        return;
      }

      const locs = (allLocs ?? []).filter((l) => !isHiddenOutsideCorso(l.tags));

      // Bouw picks-map op per sectie
      const picksMap: Record<string, string[]> = {};
      if (!picksError) {
        for (const p of rawPicks ?? []) {
          if (!picksMap[p.section_key]) picksMap[p.section_key] = [];
          picksMap[p.section_key].push(p.location_id);
        }
      }
      setPicksBySection(picksMap);

      // Beste bloei: picks hebben voorrang, anders automatisch op bloeistatus
      const bloomPickIds = picksMap["best_blooms"];
      if (bloomPickIds?.length) {
        setBestBlooms(bloomPickIds.map((id) => locs.find((l) => l.id === id)!).filter(Boolean));
      } else {
        const blooming = locs.filter((l) => l.bloom_status === "peak" || l.bloom_status === "blooming");
        const featured = blooming.filter((l) => l.is_featured);
        setBestBlooms((featured.length > 0 ? featured : blooming).slice(0, 12));
      }

      // Fotoplekken: picks hebben voorrang, anders automatisch op categorie
      const photoPickIds = picksMap["photo_spots"];
      setPhotoSpots(
        photoPickIds?.length
          ? photoPickIds.map((id) => locs.find((l) => l.id === id)!).filter(Boolean)
          : locs.filter((l) => l.category === "photo_spot"),
      );

      setAllLocations(locs);
      setAllRoutes(routes ?? []);
      setLoading(false);
    }
    fetchData();
  }, [reloadKey]);

  // Herbereken aanbevolen locaties als data, prefs of picks wijzigt
  useEffect(() => {
    if (allLocations.length === 0) return;
    const recPickIds = picksBySection["recommended"];
    if (recPickIds?.length) {
      setRecommended(recPickIds.map((id) => allLocations.find((l) => l.id === id)!).filter(Boolean));
    } else {
      setRecommended(getRecommended(allLocations, prefs));
    }
  }, [allLocations, prefs, picksBySection]);

  // Sorteer locaties op afstand en sla coördinaten op
  const applyNearMe = useCallback(
    (coords: { lat: number; lon: number }) => {
      setUserCoords(coords);
      setNearMeLoading(false);
      setRecommended(
        [...allLocations]
          .filter((l) => l.latitude != null && l.longitude != null)
          .sort(
            (a, b) =>
              distanceKm(coords.lat, coords.lon, a.latitude!, a.longitude!) -
              distanceKm(coords.lat, coords.lon, b.latitude!, b.longitude!),
          )
          .slice(0, MAX_RECOMMENDED),
      );
    },
    [allLocations],
  );

  const handleNearMe = useCallback(() => {
    const cached = getCachedCoords();
    if (cached) {
      applyNearMe({ lat: cached.lat, lon: cached.lng });
      return;
    }
    if (!navigator.geolocation) return;
    setNearMeLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setCachedCoords(coords.lat, coords.lon);
        applyNearMe(coords);
      },
      () => setNearMeLoading(false),
    );
  }, [applyNearMe]);

  // Zoekresultaten op basis van debounced query
  // Horeca en fietsverhuur: na "Bij mij" op afstand. Anders eerst de keuzes uit
  // admin (homepage_picks, in die volgorde), daarna uitgelicht, dan met foto.
  // Keuzes vullen aan i.p.v. te vervangen: de lijst blijft compleet.
  const byCategory = useCallback(
    (category: Category, pickKey: string) => {
      const list = allLocations.filter((l) => l.category === category);
      if (userCoords) {
        const km = (l: Location) =>
          l.latitude != null && l.longitude != null
            ? distanceKm(userCoords.lat, userCoords.lon, l.latitude, l.longitude)
            : Infinity;
        return list.sort((a, b) => km(a) - km(b));
      }
      const pickIds = picksBySection[pickKey] ?? [];
      const rank = (l: Location) => {
        const i = pickIds.indexOf(l.id);
        return i === -1 ? Infinity : i;
      };
      return list.sort((a, b) =>
        rank(a) - rank(b)
        || Number(b.is_featured) - Number(a.is_featured)
        || Number(!!b.image_url) - Number(!!a.image_url));
    },
    [allLocations, userCoords, picksBySection],
  );
  const horeca      = useMemo(() => byCategory("food", "horeca"), [byCategory]);
  const bikeRentals = useMemo(() => byCategory("bike_rental", "bike_rental"), [byCategory]);

  const searchResults = useMemo<Location[] | null>(() => {
    if (!searchQuery) return null;
    const q = searchQuery.toLowerCase();
    return allLocations.filter(
      (l) => l.title.toLowerCase().includes(q) || l.address?.toLowerCase().includes(q),
    );
  }, [searchQuery, allLocations]);

  return {
    locations: allLocations,
    bestBlooms,
    recommended,
    recommendedRoutes: getRecommendedRoutes(allRoutes, prefs),
    photoSpots,
    horeca,
    bikeRentals,
    prefs,
    loading,
    error,
    reload: () => setReloadKey((k) => k + 1),
    searchResults,
    nearMeLoading,
    userCoords,
    handleNearMe,
  };
}
