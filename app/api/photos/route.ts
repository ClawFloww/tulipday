import { NextRequest, NextResponse } from "next/server";
import { withCors } from "@/lib/cors";
import { createAdminClient } from "@/lib/supabase-admin";
import type { UnsplashPhoto } from "@/lib/unsplash";

// Extra foto's bij één locatie, gezocht bij Unsplash. Via de server, want de
// sleutel moet volgens de API-richtlijnen geheim blijven. De zoekterm komt uit
// onze eigen locatie, zodat niemand vrij kan zoeken op onze limiet.
// Een zoekresultaat wordt een uur gedeeld door alle bezoekers.

const MAX_PHOTOS = 8;
const CACHE_SECONDS = 3600;
const UUID = /^[0-9a-f-]{36}$/i;

type UnsplashSearchResponse = {
  results: {
    id: string;
    urls: { small: string };
    alt_description: string | null;
    user: { name: string; links: { html: string } };
    links: { html: string };
  }[];
};

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const json = (body: unknown, status = 200) => withCors(req, NextResponse.json(body, { status }));

  // Alleen hier lezen, nooit in clientcode: dan komt hij ondanks NEXT_PUBLIC_ niet in de browser.
  // trim: een meegekopieerde regelovergang in de variabele geeft anders een 401
  const key = process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY?.trim();
  if (!key) return json({ error: "not_configured" }, 503);
  if (!UUID.test(id)) return json({ error: "invalid_id" }, 400);

  const { data: loc } = await createAdminClient()
    .from("locations")
    .select("title")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (!loc) return json({ error: "not_found" }, 404);

  try {
    const params = new URLSearchParams({
      query: `${loc.title} bloemen tulips`,
      per_page: String(MAX_PHOTOS),
      orientation: "landscape",
    });
    const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
      headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
      next: { revalidate: CACHE_SECONDS },
    });
    if (!res.ok) {
      console.error("[photos] Unsplash mislukt:", res.status);
      return json({ error: "upstream" }, 502);
    }
    const data = (await res.json()) as UnsplashSearchResponse;
    const photos: UnsplashPhoto[] = data.results.map((p) => ({
      id: p.id,
      thumbUrl: p.urls.small,
      altDescription: p.alt_description ?? "",
      photographerName: p.user.name,
      photographerLink: p.user.links.html,
      photoLink: p.links.html,
    }));
    return json(photos);
  } catch (err) {
    console.error("[photos] Unsplash niet bereikbaar:", err);
    return json({ error: "upstream" }, 502);
  }
}
