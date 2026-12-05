// Volgt een GPS-fix langs de routelijn: waar ben je op de route, hoe ver ben je
// ervan af en ben je echt van de route af (niet één uitschieter van de GPS).
// Twee manieren om een verkeerde afslag te zien:
// - ver van de lijn: verder dan OFF_ROUTE_M én verder dan de GPS-nauwkeurigheid;
// - andere kant op: je beweegt duidelijk een andere richting dan de route en
//   zit al HEADING_OFF_M van de lijn, met goede GPS. Dat zie je na 10–15 m.
// In beide gevallen pas na OFF_ROUTE_FIXES fixes op rij.

import { angleDiff, bearingAt, project, type LngLat, type NavLine } from "./geometry";

export const OFF_ROUTE_M      = 30; // verder dan dit van de lijn telt als "van de route"
const OFF_ROUTE_FIXES         = 2;  // zoveel fixes achter elkaar voordat we herberekenen
const HEADING_OFF_M           = 15; // vanaf hier telt een afwijkende koers al mee
const HEADING_OFF_DEG         = 50; // zoveel graden anders dan de route = andere kant op
const HEADING_MAX_ACCURACY_M  = 25; // koersregel alleen bij goede GPS
const BACK_M                  = 40; // zo ver mag je terug langs de route (GPS-ruis, keren)
const AHEAD_M                 = 600; // normaal zoekvenster vooruit

export type TrackState = {
  /** Laatste betrouwbare plek langs de route; null vóór de eerste fix. */
  along:    number | null;
  offCount: number;
};

export const initialTrackState: TrackState = { along: null, offCount: 0 };

export type TrackResult = {
  state:    TrackState;
  /** Plek langs de route (bij off-route: de laatste plek op de route). */
  along:    number;
  /** Dichtstbijzijnde punt op de lijn. */
  point:    LngLat;
  /** Afstand van de fix tot de lijn, in meters. */
  offset:   number;
  onRoute:  boolean;
  /** Lang genoeg van de route af om te herberekenen. */
  offRoute: boolean;
};

/**
 * `course`: rijrichting uit de GPS (0–360) als je snel genoeg beweegt om die te
 * vertrouwen, anders null.
 */
export function trackFix(
  line: NavLine,
  pos: LngLat,
  accuracy: number | null,
  state: TrackState,
  course: number | null = null,
): TrackResult | null {
  let proj;
  if (state.along === null) {
    // Eerste fix: bij een rondje liggen start en finish op dezelfde plek, dus
    // eerst in de eerste helft zoeken
    proj = project(line, pos, 0, line.length / 2);
    if (!proj || proj.offset > OFF_ROUTE_M) {
      const all = project(line, pos);
      if (all && (!proj || all.offset < proj.offset)) proj = all;
    }
  } else {
    proj = project(line, pos, state.along - BACK_M, state.along + AHEAD_M);
    // Grote sprong (GPS-gat, snel gereden): verder vooruit zoeken, nooit ver terug
    if (!proj || proj.offset > OFF_ROUTE_M) {
      const ahead = project(line, pos, state.along - BACK_M);
      if (ahead && (!proj || ahead.offset < proj.offset)) proj = ahead;
    }
  }
  if (!proj) return null;

  const onRoute = proj.offset <= OFF_ROUTE_M;
  // Ver van de lijn, en niet te verklaren uit de onnauwkeurigheid van de fix
  const farOff = proj.offset > Math.max(OFF_ROUTE_M, accuracy ?? 0);
  const diverging = course !== null
    && proj.offset > HEADING_OFF_M
    && accuracy !== null && accuracy <= HEADING_MAX_ACCURACY_M
    && Math.abs(angleDiff(bearingAt(line, proj.along), course)) > HEADING_OFF_DEG;
  // Twijfelgeval (ver weg maar binnen de nauwkeurigheid): teller blijft staan
  const offCount = farOff || diverging ? state.offCount + 1 : onRoute ? 0 : state.offCount;
  const along = onRoute || state.along === null ? proj.along : state.along;

  return {
    state:    { along, offCount },
    along,
    point:    proj.point,
    offset:   proj.offset,
    onRoute,
    offRoute: offCount >= OFF_ROUTE_FIXES,
  };
}
