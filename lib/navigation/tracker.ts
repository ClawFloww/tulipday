// Volgt een GPS-fix langs de routelijn: waar ben je op de route, hoe ver ben je
// ervan af en ben je echt van de route af (niet één uitschieter van de GPS).
// Twee manieren om een verkeerde afslag te zien:
// - ver van de lijn: verder dan OFF_ROUTE_M én verder dan 2× de GPS-nauwkeurigheid;
// - andere kant op: je beweegt duidelijk een andere richting dan de route en
//   zit al HEADING_OFF_M van de lijn, met goede GPS. Dat zie je na 10–15 m.
// In beide gevallen pas na OFF_ROUTE_FIXES fixes op rij.
// De voortgang langs de route is voorzichtig: een onnauwkeurige fix schuift hem
// niet op, hij kan niet sneller vooruit dan je kunt rijden, en GPS-ruis zet hem
// niet terug. Terug gaat alleen als je echt omkeert, of als de vastgehouden
// plek niet meer bij de fix past (dan zat de voortgang ernaast en herstelt hij).

import { angleDiff, bearingAt, distanceM, pointAt, project, type LngLat, type NavLine } from "./geometry";

export const OFF_ROUTE_M      = 30; // verder dan dit van de lijn telt als "van de route"
const OFF_ROUTE_FIXES         = 2;  // zoveel fixes achter elkaar voordat we herberekenen
const HEADING_OFF_M           = 15; // vanaf hier telt een afwijkende koers al mee
const HEADING_OFF_DEG         = 50; // zoveel graden anders dan de route = andere kant op
const HEADING_MAX_ACCURACY_M  = 25; // koersregel alleen bij goede GPS
const BACK_M                  = 40; // zo ver mag je terug langs de route (GPS-ruis, keren)
const BACK_FAR_M              = 400; // terug zoeken als de vastgehouden plek niet meer past
const REACQUIRE_FIXES         = 5;  // zoveel fixes op rij niet passend: opnieuw over de hele route zoeken
const HELD_MIN_M              = 25; // fix verder dan dit (en 2× nauwkeurigheid) van de vastgehouden plek: past niet
const AHEAD_M                 = 600; // normaal zoekvenster vooruit
export const POOR_ACCURACY_M  = 50; // onnauwkeuriger: voortgang blijft staan
const MAX_SPEED_MPS           = 40; // sneller kan niemand langs de route (ook niet met de auto)
const REACH_MARGIN_M          = 40; // plus GPS-ruis bovenop de afstand die je kunt afleggen
const REVERSE_DEG             = 120; // koers zoveel anders dan de route = je bent omgekeerd

export type TrackState = {
  /** Laatste betrouwbare plek langs de route; null vóór de eerste fix. */
  along:    number | null;
  offCount: number;
  /** Tijd (ms) van de fix waarop `along` gebaseerd is; null = onbekend. */
  at?:      number | null;
  /** Zoveel fixes op rij pasten niet bij de vastgehouden plek. */
  misfit?:  number;
};

export const initialTrackState: TrackState = { along: null, offCount: 0, at: null, misfit: 0 };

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
 * vertrouwen, anders null. `time`: tijdstip van de fix in ms; daarmee wordt
 * begrensd hoe ver je sinds de vorige fix langs de route kunt zijn gekomen.
 */
export function trackFix(
  line: NavLine,
  pos: LngLat,
  accuracy: number | null,
  state: TrackState,
  course: number | null = null,
  time: number | null = null,
): TrackResult | null {
  let proj;
  let misfit = 0;
  if (state.along === null) {
    // Een onnauwkeurige eerste fix kan op een rondje kilometers verderop landen:
    // wachten op een betere
    if (accuracy !== null && accuracy > POOR_ACCURACY_M) return null;
    // Eerste fix: bij een rondje liggen start en finish op dezelfde plek, dus
    // eerst in de eerste helft zoeken
    proj = project(line, pos, 0, line.length / 2, course);
    if (!proj || proj.offset > OFF_ROUTE_M) {
      const all = project(line, pos, -Infinity, Infinity, course);
      if (all && (!proj || all.offset < proj.offset)) proj = all;
    }
  } else {
    // Zo ver kun je sinds de vorige fix gekomen zijn
    const dt = time !== null && state.at != null ? Math.max(0, (time - state.at) / 1000) : null;
    const reach = dt === null ? Infinity : MAX_SPEED_MPS * dt + REACH_MARGIN_M;
    // Past de vastgehouden plek niet meer bij de fix, dan ook verder terug zoeken
    misfit = heldFits(line, pos, accuracy, state.along) ? 0 : (state.misfit ?? 0) + 1;
    const back = misfit > 0 ? BACK_FAR_M : BACK_M;
    proj = misfit >= REACQUIRE_FIXES
      // De voortgang is kwijt (bijv. een slechte eerste fix op een rondje): opnieuw zoeken
      ? project(line, pos, -Infinity, Infinity, course)
      : project(line, pos, state.along - back, state.along + Math.min(AHEAD_M, reach), course);
    // Grote sprong (GPS-gat, snel gereden): verder vooruit zoeken, nooit ver terug
    if (misfit < REACQUIRE_FIXES && (!proj || proj.offset > OFF_ROUTE_M)) {
      const ahead = project(line, pos, state.along - back, state.along + reach, course);
      if (ahead && (!proj || ahead.offset < proj.offset)) proj = ahead;
    }
  }
  if (!proj) return null;

  const onRoute = proj.offset <= OFF_ROUTE_M;
  // Ver van de lijn, en niet te verklaren uit de onnauwkeurigheid van de fix
  // (die geeft ongeveer de 68%-straal; fouten tot twee keer zo groot komen voor)
  const farOff = proj.offset > Math.max(OFF_ROUTE_M, 2 * (accuracy ?? 0));
  const diverging = course !== null
    && proj.offset > HEADING_OFF_M
    && accuracy !== null && accuracy <= HEADING_MAX_ACCURACY_M
    && Math.abs(angleDiff(bearingAt(line, proj.along), course)) > HEADING_OFF_DEG;
  // Twijfelgeval (ver weg maar binnen de nauwkeurigheid): teller blijft staan
  const offCount = farOff || diverging ? state.offCount + 1 : onRoute ? 0 : state.offCount;

  let along = proj.along;
  let moved = true;
  let trusted = true;
  if (state.along !== null) {
    const poor = accuracy !== null && accuracy > POOR_ACCURACY_M;
    // Achteruit langs de route alleen als je echt de andere kant op beweegt,
    // of als de vastgehouden plek al een paar fixes niet meer bij je past
    // (één uitschieter die verkeerd zegt hoe nauwkeurig hij is, telt niet)
    const reversed = course !== null && Math.abs(angleDiff(bearingAt(line, proj.along), course)) > REVERSE_DEG;
    const backOk = reversed || misfit >= OFF_ROUTE_FIXES;
    if (!onRoute || poor || (proj.along < state.along && !backOk)) {
      along = state.along;
      moved = false;
      trusted = onRoute && !poor;
    }
  }

  return {
    // Ook een vastgehouden plek telt als gemeten als de fix goed is en op de
    // route ligt: anders groeit het bereik bij stilstand en springt hij vooruit
    state:    { along, offCount, at: trusted ? time : state.at ?? null, misfit: moved ? 0 : misfit },
    along,
    point:    moved ? proj.point : pointAt(line, along),
    offset:   proj.offset,
    onRoute,
    offRoute: offCount >= OFF_ROUTE_FIXES,
  };
}

/** Ligt de fix nog dicht genoeg bij de vastgehouden plek op de lijn? */
function heldFits(line: NavLine, pos: LngLat, accuracy: number | null, along: number): boolean {
  return distanceM(pos, pointAt(line, along)) <= Math.max(HELD_MIN_M, 2 * (accuracy ?? 0));
}
