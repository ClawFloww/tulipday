// Feed van de homepagina: filteren op dorp, categorietegel en filters, en
// sorteren. Pure functies, getest in __tests__/homeFeed.test.ts.

import { BLOOM_RANK } from "@/lib/bloomStatus";
import { distanceM } from "@/lib/geo";
import { isCurrentlyOpen } from "@/lib/openingHours";
import { premiumFirst, type PackageTier } from "@/lib/partnerPackages";
import { nearestVillage, villageInText, type VillageId } from "@/lib/villages";
import type { Category, Location } from "@/lib/types";

/** Tegels die de feed filteren (de overige tegels zijn links). */
export type FeedCategory = "popular" | Extract<Category, "flower_field" | "photo_spot" | "food" | "attraction" | "bike_rental">;

export type FeedFilter = "in_bloom" | "open_now" | "free" | "kids" | "parking";
export const FEED_FILTERS: readonly FeedFilter[] = ["in_bloom", "open_now", "free", "kids", "parking"];

/** Parkeren hoort niet in een ontdekfeed. */
const HIDDEN_CATEGORIES: readonly Category[] = ["parking"];

/** Plekken die korter dan dit geleden zijn toegevoegd, krijgen het label "Nieuw". */
const NEW_FOR_MS = 14 * 86_400_000;

export function isNewLocation(loc: Location, now: Date = new Date()): boolean {
  const created = Date.parse(loc.created_at);
  return Number.isFinite(created) && now.getTime() - created < NEW_FOR_MS;
}

export function isInBloom(loc: Location): boolean {
  return loc.bloom_status === "peak" || loc.bloom_status === "blooming";
}

/** Dorp uit het adres, dan uit de titel, anders het dichtstbijzijnde kerndorp. */
export function villageOf(loc: Location): VillageId | null {
  const named = villageInText(loc.address) ?? villageInText(loc.title);
  if (named) return named;
  if (loc.latitude == null || loc.longitude == null) return null;
  return nearestVillage(loc.latitude, loc.longitude);
}

function matchesFilter(loc: Location, filter: FeedFilter): boolean {
  switch (filter) {
    case "in_bloom": return isInBloom(loc);
    case "open_now": return isCurrentlyOpen(loc.opening_hours) === true;
    case "free":     return !!loc.tags?.includes("free");
    case "kids":     return !!loc.tags?.includes("kids");
    case "parking":  return !!loc.parking_info;
  }
}

// Populair: in bloei, dan uitgelicht, dan met foto, dan fotoscore
function popularRank(a: Location, b: Location): number {
  const bloom = (l: Location) => (l.bloom_status && isInBloom(l) ? BLOOM_RANK[l.bloom_status] : 9);
  return bloom(a) - bloom(b)
    || Number(b.is_featured) - Number(a.is_featured)
    || Number(!!b.image_url) - Number(!!a.image_url)
    || (b.photo_score ?? 0) - (a.photo_score ?? 0);
}

export type FeedOptions = {
  category: FeedCategory;
  /** null = alle dorpen */
  village:  VillageId | null;
  filters:  readonly FeedFilter[];
  /** Echte positie van de gebruiker (geen terugval): horeca en fietsverhuur op afstand */
  coords?:  { lat: number; lng: number } | null;
  /** Partnerpakket per locatie-id: Premium bovenaan horeca en fietsverhuur */
  tierOf?:  (id: string) => PackageTier | undefined;
};

export function buildHomeFeed(locations: readonly Location[], opts: FeedOptions): Location[] {
  const list = locations.filter((l) =>
    !HIDDEN_CATEGORIES.includes(l.category)
    && (opts.category === "popular" || l.category === opts.category)
    && (opts.village === null || villageOf(l) === opts.village)
    && opts.filters.every((f) => matchesFilter(l, f)));

  if (opts.category === "food" || opts.category === "bike_rental") {
    const { coords } = opts;
    const byDistance = coords
      ? list.sort((a, b) => dist(coords, a) - dist(coords, b))
      : list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || Number(!!b.image_url) - Number(!!a.image_url));
    return opts.tierOf ? premiumFirst(byDistance, opts.tierOf) : byDistance;
  }
  return list.sort(popularRank);
}

function dist(from: { lat: number; lng: number }, loc: Location): number {
  if (loc.latitude == null || loc.longitude == null) return Infinity;
  return distanceM(from.lat, from.lng, loc.latitude, loc.longitude);
}
