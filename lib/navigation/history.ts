// Historische weetjes onderweg: welk weetje (tabel history_facts) toon je bij
// deze GPS-positie? Pure functies; laden en tonen gebeurt in NavigationView.

import { distanceM, project, type LngLat, type NavLine } from "./geometry";

export type HistoryFact = {
  id:         string;
  slug:       string;
  latitude:   number;
  longitude:  number;
  /** place: zichtbare plek, vooruit langs de route; area: dorp of streek, rond het middelpunt. */
  kind:       "place" | "area";
  /** place: hoe ver de plek van de route mag liggen; area: straal rond het middelpunt. */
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

/** Waar je nu langs de hoofdroute bent; null op een aanrij-/terugleidroute. */
export type RoutePosition = { line: NavLine; along: number } | null;

/** Een gekozen weetje; `along` = plek langs de hoofdroute (alleen bij kind place). */
export type PickedFact = { fact: HistoryFact; along: number | null };

/**
 * Het weetje om nu te tonen, of null. Mits de vorige minstens
 * HISTORY_COOLDOWN_MS geleden is en de GPS nauwkeurig genoeg:
 * - eerst een plek die binnen `lookaheadM` vóór je langs de route ligt en
 *   hooguit radius_m van de route af (de dichtstbijzijnde langs de route);
 * - anders een gebied waar je binnen de straal van het middelpunt bent.
 * Plekken die al achter je liggen of alleen op afstand langskomen tellen niet.
 */
export function pickHistoryFact(
  facts: HistoryFact[],
  pos: LngLat,
  route: RoutePosition,
  lookaheadM: number,
  accuracy: number | null,
  shown: ReadonlySet<string>,
  lastShownAt: number | null,
  now: number,
): PickedFact | null {
  if (accuracy !== null && accuracy > HISTORY_MAX_ACCURACY_M) return null;
  if (lastShownAt !== null && now - lastShownAt < HISTORY_COOLDOWN_MS) return null;

  let place: PickedFact | null = null;
  let placeAhead = Infinity;
  let area: HistoryFact | null = null;
  let areaD = Infinity;
  for (const f of facts) {
    if (shown.has(f.id)) continue;
    const point: LngLat = [f.longitude, f.latitude];
    if (f.kind === "area") {
      const d = distanceM(pos, point);
      if (d <= f.radius_m && d < areaD) { area = f; areaD = d; }
    } else if (route) {
      // Alleen in het stuk route vóór je zoeken (rondjes komen vaker langs dezelfde plek)
      const p = project(route.line, point, route.along, route.along + lookaheadM);
      if (!p || p.offset > f.radius_m) continue;
      const ahead = p.along - route.along;
      // Een plek vóór of voorbij het venster wordt op de rand geprojecteerd: die telt niet
      if (ahead > 0 && ahead < lookaheadM && ahead < placeAhead) { place = { fact: f, along: p.along }; placeAhead = ahead; }
    }
  }
  if (place) return place;
  return area ? { fact: area, along: null } : null;
}
