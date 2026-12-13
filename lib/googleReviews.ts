// Google-reviews voor attracties en horeca (alleen op de locatiepagina).
// /api/reviews haalt ze live op bij Google Places API (New); de voorwaarden
// van Google staan niet toe dat we score of reviews opslaan of cachen.

import { apiUrl } from "@/lib/links";
import type { Category } from "@/lib/types";

export const REVIEW_CATEGORIES: readonly Category[] = ["attraction", "food"];

export type GoogleReview = {
  author: string;
  authorUrl: string | null;
  authorPhoto: string | null;
  rating: number;
  when: string;
  text: string;
};

export type GoogleReviews = {
  rating: number;
  count: number;
  mapsUrl: string;
  reviews: GoogleReview[];
};

/** null = geen reviews (of Google niet bereikbaar): het blok blijft dan weg. */
export async function fetchGoogleReviews(locationId: string, locale: string): Promise<GoogleReviews | null> {
  try {
    const qs = new URLSearchParams({ id: locationId, locale });
    const res = await fetch(apiUrl(`/api/reviews?${qs}`), { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as GoogleReviews;
  } catch {
    return null;
  }
}
