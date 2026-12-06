// Historische weetjes onderweg: welk weetje (tabel history_facts) toon je bij
// deze GPS-positie? Pure functies; laden en tonen gebeurt in NavigationView.

import { distanceM, type LngLat, type NavLine } from "./geometry";

export type HistoryFact = {
  id:         string;
  slug:       string;
  latitude:   number;
  longitude:  number;
  radius_m:   number;
  year_label: string | null;
  /** Per taal, minstens "nl". */
  title:      Record<string, string>;
  body:       Record<string, string>;
};

/** Minimale tijd tussen twee weetjes, zodat ze geen ruis worden. */
export const HISTORY_COOLDOWN_MS = 3 * 60_000;
/** Bij slechtere GPS geen weetje: je zou een plek kunnen "passeren" waar je niet bent. */
export const HISTORY_MAX_ACCURACY_M = 75;
/** Zo ver rond de route worden weetjes geladen (grootste straal in de tabel). */
export const HISTORY_ROUTE_MARGIN_M = 3000;

/** Tekst in de taal van de gebruiker, anders Nederlands, anders Engels. */
export function localizedText(texts: Record<string, string>, locale: string): string {
  return texts[locale] ?? texts.nl ?? texts.en ?? "";
}

/** Rechthoek (min/max lat/lng) om een lijn, met marge in meters. */
export function lineBounds(line: NavLine, marginM = HISTORY_ROUTE_MARGIN_M) {
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const [lng, lat] of line.coords) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  const dLat = marginM / 111_320;
  const dLng = marginM / (111_320 * Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180));
  return { minLat: minLat - dLat, maxLat: maxLat + dLat, minLng: minLng - dLng, maxLng: maxLng + dLng };
}

/**
 * Het weetje om nu te tonen, of null: het dichtstbijzijnde nog niet getoonde
 * weetje binnen zijn straal, mits de vorige minstens HISTORY_COOLDOWN_MS
 * geleden is en de GPS nauwkeurig genoeg.
 */
export function pickHistoryFact(
  facts: HistoryFact[],
  pos: LngLat,
  accuracy: number | null,
  shown: ReadonlySet<string>,
  lastShownAt: number | null,
  now: number,
): HistoryFact | null {
  if (accuracy !== null && accuracy > HISTORY_MAX_ACCURACY_M) return null;
  if (lastShownAt !== null && now - lastShownAt < HISTORY_COOLDOWN_MS) return null;
  let best: HistoryFact | null = null;
  let bestD = Infinity;
  for (const f of facts) {
    if (shown.has(f.id)) continue;
    const d = distanceM(pos, [f.longitude, f.latitude]);
    if (d <= f.radius_m && d < bestD) { best = f; bestD = d; }
  }
  return best;
}
