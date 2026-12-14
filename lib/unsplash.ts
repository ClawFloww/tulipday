// Extra foto's van Unsplash op de locatiepagina, via /api/photos.

import { apiUrl } from "@/lib/links";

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
