// Unsplash: extra foto's op de locatiepagina (via /api/photos) en het
// rechtstreeks tonen van opgeslagen Unsplash-foto's.

import { apiUrl } from "@/lib/links";
import type { ImageLoader } from "next/image";

const loadFromUnsplash: ImageLoader = ({ src, width, quality }) => {
  const url = new URL(src);
  url.searchParams.set("w", String(Math.min(width, 1600)));
  url.searchParams.set("q", String(quality ?? 75));
  return url.toString();
};

/**
 * `loader` voor next/image bij foto's uit de database. Unsplash eist dat hun
 * foto's van hun eigen server komen (met behoud van `ixid`), dus niet via onze
 * beeldoptimalisatie. Andere foto's: undefined = de gewone optimalisatie.
 */
export function unsplashLoader(src: string | null | undefined): ImageLoader | undefined {
  return src?.startsWith("https://images.unsplash.com/") ? loadFromUnsplash : undefined;
}

export interface UnsplashPhoto {
  id: string;
  /** Rechtstreeks van images.unsplash.com tonen (hotlinken is verplicht) */
  thumbUrl: string;
  altDescription: string;
  photographerName: string;
  photographerLink: string;
  photoLink: string;
}

/** Leeg = geen foto's (of Unsplash niet bereikbaar): de strook blijft dan weg. */
export async function fetchUnsplashPhotos(locationId: string): Promise<UnsplashPhoto[]> {
  try {
    const res = await fetch(apiUrl(`/api/photos?id=${locationId}`));
    if (!res.ok) return [];
    return (await res.json()) as UnsplashPhoto[];
  } catch {
    return [];
  }
}
