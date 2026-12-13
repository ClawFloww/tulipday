import { NextRequest, NextResponse } from "next/server";
import { withCors } from "@/lib/cors";
import { REVIEW_CATEGORIES, type GoogleReview, type GoogleReviews } from "@/lib/googleReviews";
import { createAdminClient } from "@/lib/supabase-admin";

// Google-score, aantal reviews en max. 3 reviewteksten voor één attractie of
// horecazaak. Live opgehaald bij Google Places API (New): de voorwaarden van
// Google staan alleen het bewaren van de place ID toe, dus geen cache hier en
// niets in Supabase. Er gaan geen gegevens van de gebruiker naar Google.
//
// Kosten: elke aanroep is één Place Details (Enterprise + Atmosphere); het
// opzoeken van de place ID (Text Search, alleen ID's) is gratis.

export const dynamic = "force-dynamic";

const PLACES = "https://places.googleapis.com/v1";
const MAX_REVIEWS = 3;
const LANGUAGE: Record<string, string> = { nl: "nl", en: "en", de: "de", fr: "fr", es: "es", zh: "zh-CN" };
const UUID = /^[0-9a-f-]{36}$/i;

type PlaceDetails = {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: {
    rating?: number;
    relativePublishTimeDescription?: string;
    text?: { text?: string };
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  }[];
};

function json(req: NextRequest, body: unknown, status = 200): NextResponse {
  const res = NextResponse.json(body, { status });
  res.headers.set("Cache-Control", "no-store");
  return withCors(req, res);
}

async function findPlaceId(key: string, query: string, lat: number, lng: number): Promise<string | null> {
  const res = await fetch(`${PLACES}/places:searchText`, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id" },
    body: JSON.stringify({
      textQuery: query,
      pageSize: 1,
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: 300 } },
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { places?: { id?: string }[] };
  return data.places?.[0]?.id ?? null;
}

export async function GET(req: NextRequest) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return json(req, { error: "not_configured" }, 503);

  const id = req.nextUrl.searchParams.get("id") ?? "";
  const language = LANGUAGE[req.nextUrl.searchParams.get("locale") ?? ""] ?? "en";
  if (!UUID.test(id)) return json(req, { error: "invalid_id" }, 400);

  const { data: loc } = await createAdminClient()
    .from("locations")
    .select("title, address, category, latitude, longitude, google_place_id")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (!loc || !REVIEW_CATEGORIES.includes(loc.category) || loc.latitude == null || loc.longitude == null) {
    return json(req, { error: "not_found" }, 404);
  }

  try {
    const query = loc.address ? `${loc.title}, ${loc.address}` : loc.title;
    const placeId = loc.google_place_id ?? (await findPlaceId(key, query, loc.latitude, loc.longitude));
    if (!placeId) return json(req, { error: "not_found" }, 404);

    const res = await fetch(`${PLACES}/places/${placeId}?languageCode=${language}`, {
      cache: "no-store",
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,reviews" },
    });
    if (!res.ok) {
      console.error("[reviews] Place Details mislukt:", res.status);
      return json(req, { error: "upstream" }, 502);
    }
    const place = (await res.json()) as PlaceDetails;
    if (!place.rating || !place.userRatingCount || !place.googleMapsUri) return json(req, { error: "not_found" }, 404);

    const reviews: GoogleReview[] = (place.reviews ?? [])
      .filter((r) => r.text?.text && r.authorAttribution?.displayName && r.rating)
      .slice(0, MAX_REVIEWS)
      .map((r) => ({
        author: r.authorAttribution!.displayName!,
        authorUrl: r.authorAttribution!.uri ?? null,
        authorPhoto: r.authorAttribution!.photoUri ?? null,
        rating: r.rating!,
        when: r.relativePublishTimeDescription ?? "",
        text: r.text!.text!,
      }));

    const body: GoogleReviews = {
      rating: place.rating,
      count: place.userRatingCount,
      mapsUrl: place.googleMapsUri,
      reviews,
    };
    return json(req, body);
  } catch (err) {
    console.error("[reviews] Google niet bereikbaar:", err);
    return json(req, { error: "upstream" }, 502);
  }
}
