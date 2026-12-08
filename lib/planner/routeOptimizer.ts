// Route optimizer — selecteert en sorteert stops op basis van tijdsbudget
// Strategie: eerst één ankerstop per gekozen vibe, daarna aanvullen met topscorers
// in de buurt (max 2 per dorp); volgorde via nearest-neighbor TSP + 2-opt

import { distanceKm } from "@/lib/geo";
import { isOffSeason } from "./scoring";
import type { ScoredLocation, PlannedStop, DayPlan, PlanNotice, PlannerProfile, RouteVariant, TimeBudget, Transport, Vibe } from "./types";

// ── Tijdsbudgetten (in minuten) ───────────────────────────────────────────
const BUDGET_MINUTES: Record<TimeBudget, number> = {
  "2h":   120,
  "half": 240,
  "full": 420,
};

// Reistijd per km per vervoersmiddel (minuten/km)
export const TRAVEL_MIN_PER_KM: Record<Transport, number> = {
  walking:  12,
  cycling:   4,
  car:       2,
};

// Wegen lopen niet hemelsbreed: echte afstand ≈ 1,3 × de rechte lijn
export const DETOUR_FACTOR = 1.3;

// Met de auto komt er per stop parkeren en naar de plek lopen bij
export const PARKING_MIN: Record<Transport, number> = {
  walking: 0,
  cycling: 0,
  car:     5,
};

// Afstandsstraf (scorepunten per km) bij het kiezen van stops: houdt de route
// compact, vooral te voet
const DISTANCE_PENALTY_PER_KM: Record<Transport, number> = {
  walking: 0.15,
  cycling: 0.04,
  car:     0.01,
};

const MAX_STOPS            = 8;
// Hooguit zoveel eetstops per dag: lunch, en bij een hele dag nog koffie of ijs
const MAX_FOOD_STOPS: Record<TimeBudget, number> = { "2h": 1, half: 1, full: 2 };
const MAX_STOPS_PER_VILLAGE = 2;
// Minder stops dan dit: nog een ronde zonder het maximum per dorp
const MIN_STOPS            = 3;
// Met wensen: korter dan dit deel van het tijdsbudget geldt als "weinig plekken"
const NEEDS_SHORT_DAY      = 0.6;

// ── Preset dorpen voor clustering ─────────────────────────────────────────
const VILLAGES = [
  { id: "lisse",      lat: 52.258, lng: 4.558 },
  { id: "hillegom",   lat: 52.292, lng: 4.579 },
  { id: "sassenheim", lat: 52.227, lng: 4.524 },
  { id: "noordwijk",  lat: 52.237, lng: 4.441 },
  { id: "voorhout",   lat: 52.213, lng: 4.490 },
  { id: "keukenhof",  lat: 52.271, lng: 4.546 },
  { id: "noordwijkerhout", lat: 52.262, lng: 4.493 },
  { id: "de-zilk",    lat: 52.298, lng: 4.546 },
];

// ── Dichtstbijzijnd dorp ──────────────────────────────────────────────────
function nearestVillage(lat: number, lng: number): string {
  let best = VILLAGES[0].id;
  let bestDist = Infinity;
  for (const v of VILLAGES) {
    const d = distanceKm(lat, lng, v.lat, v.lng);
    if (d < bestDist) { bestDist = d; best = v.id; }
  }
  return best;
}

// ── Nearest-neighbor TSP op een lijst stops ───────────────────────────────
function sortByNearestNeighbor(stops: ScoredLocation[]): ScoredLocation[] {
  if (stops.length <= 2) return stops;
  const remaining = [...stops];
  const ordered: ScoredLocation[] = [remaining.shift()!];
  while (remaining.length) {
    const last = ordered[ordered.length - 1];
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = distanceKm(last.latitude, last.longitude, remaining[i].latitude, remaining[i].longitude);
      if (d < nearestDist) { nearestDist = d; nearestIdx = i; }
    }
    ordered.push(remaining.splice(nearestIdx, 1)[0]);
  }
  return ordered;
}

// ── Totale routelengte in km ──────────────────────────────────────────────
function routeDistanceKm(route: ScoredLocation[]): number {
  let d = 0;
  for (let i = 0; i < route.length - 1; i++) {
    d += distanceKm(route[i].latitude, route[i].longitude, route[i + 1].latitude, route[i + 1].longitude);
  }
  return d;
}

// ── 2-opt verbetering: keer segmenten om zolang de route korter wordt ─────
function twoOpt(route: ScoredLocation[]): ScoredLocation[] {
  if (route.length <= 3) return route;
  let best = [...route];
  let improved = true;

  while (improved) {
    improved = false;
    for (let i = 1; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];
        if (routeDistanceKm(candidate) < routeDistanceKm(best)) {
          best = candidate;
          improved = true;
        }
      }
    }
  }
  return best;
}

// ── Afstand over de weg (km) en reistijd (minuten) tussen twee punten ────
function roadKm(
  from: { lat: number; lng: number },
  to:   { lat: number; lng: number },
): number {
  return distanceKm(from.lat, from.lng, to.lat, to.lng) * DETOUR_FACTOR;
}

export function travelMinutes(
  from: { lat: number; lng: number },
  to:   { lat: number; lng: number },
  transport: Transport,
): number {
  return Math.round(roadKm(from, to) * TRAVEL_MIN_PER_KM[transport]) + PARKING_MIN[transport];
}

// ── Volgorde + totale tijd (reizen + bezoeken) van een set stops ──────────
function orderStops(stops: ScoredLocation[]): ScoredLocation[] {
  return twoOpt(sortByNearestNeighbor(stops));
}

function routeMinutes(route: ScoredLocation[], transport: Transport): number {
  let min = 0;
  for (let i = 0; i < route.length; i++) {
    min += route[i].avgVisitMin;
    if (i > 0) {
      min += travelMinutes(
        { lat: route[i - 1].latitude, lng: route[i - 1].longitude },
        { lat: route[i].latitude,     lng: route[i].longitude },
        transport,
      );
    }
  }
  return min;
}

// ── Lunch rond het middaguur ──────────────────────────────────────────────
// Dag begint om 09:00: een eetstop begint bij voorkeur tussen 12:00 en 13:00
const LUNCH_FROM_MIN = 180;
const LUNCH_TO_MIN   = 240;

function startMinOf(route: ScoredLocation[], stop: ScoredLocation, transport: Transport): number {
  let min = 0;
  for (let i = 0; i < route.length; i++) {
    if (i > 0) {
      min += travelMinutes(
        { lat: route[i - 1].latitude, lng: route[i - 1].longitude },
        { lat: route[i].latitude,     lng: route[i].longitude },
        transport,
      );
    }
    if (route[i] === stop) return min;
    min += route[i].avgVisitMin;
  }
  return min;
}

function lunchDeviation(startMin: number): number {
  return Math.max(0, LUNCH_FROM_MIN - startMin) + Math.max(0, startMin - LUNCH_TO_MIN);
}

const isFood = (l: ScoredLocation) => l.category === "food";

// Niet met eten beginnen om 09:00, en niet twee eetstops achter elkaar
// (telt als zoveel minuten afwijking)
const FOOD_FIRST_PENALTY = 60;
const FOOD_ADJACENT_PENALTY = 60;

/** Afwijking van de best geplaatste eetstop + straffen voor eten als eerste of achter elkaar. */
function lunchCost(route: ScoredLocation[], transport: Transport): number {
  const foods = route.filter(isFood);
  const deviation = Math.min(...foods.map((f) => lunchDeviation(startMinOf(route, f, transport))));
  let cost = deviation + (route.length > 1 && isFood(route[0]) ? FOOD_FIRST_PENALTY : 0);
  for (let i = 1; i < route.length; i++) {
    if (isFood(route[i]) && isFood(route[i - 1])) cost += FOOD_ADJACENT_PENALTY;
  }
  return cost;
}

/**
 * Schuift een eetstop naar het middaguur en haalt eten weg als eerste stop:
 * probeert elke eetstop op elke plek, in beide richtingen van de route.
 * Kosten = minuten buiten 12:00–13:00 + straf voor eten als eerste stop + extra
 * reisminuten; het tijdsbudget blijft gelden. Niet bij een route van 2 uur
 * (09:00–11:00, dan is het koffie).
 */
function placeLunch(route: ScoredLocation[], profile: PlannerProfile, budget: number): ScoredLocation[] {
  if (profile.time === "2h") return route;
  const foods = route.filter(isFood);
  if (!foods.length) return route;

  const { transport } = profile;
  const baseMin = routeMinutes(route, transport);
  const limit = Math.max(budget, baseMin);
  let best = route;
  let bestCost = lunchCost(route, transport);
  if (bestCost === 0) return route;

  for (const order of [route, [...route].reverse()]) {
    for (const food of foods) {
      const rest = order.filter((l) => l !== food);
      for (let p = 0; p <= rest.length; p++) {
        const candidate = [...rest.slice(0, p), food, ...rest.slice(p)];
        const min = routeMinutes(candidate, transport);
        if (min > limit) continue;
        const cost = lunchCost(candidate, transport) + (min - baseMin);
        if (cost < bestCost) { bestCost = cost; best = candidate; }
      }
    }
  }
  return best;
}

// ── Score min afstandsstraf tot de dichtstbijzijnde al gekozen stop ──────
function rankNear(loc: ScoredLocation, chosen: ScoredLocation[], transport: Transport, penaltyFactor = 1): number {
  if (chosen.length === 0) return loc.score;
  let nearest = Infinity;
  for (const c of chosen) {
    nearest = Math.min(nearest, distanceKm(loc.latitude, loc.longitude, c.latitude, c.longitude));
  }
  return loc.score - nearest * DISTANCE_PENALTY_PER_KM[transport] * penaltyFactor;
}

/**
 * Eén ankerstop per gekozen vibe, zodat elk aangevinkt onderwerp in de route
 * zit. Een stop kan meerdere vibes dekken (bloemenveld: bloemen, natuur,
 * fotografie). Zeldzame vibes eerst, zodat de route rond die plekken ligt.
 */
function pickVibeAnchors(scored: ScoredLocation[], profile: PlannerProfile, penaltyFactor: number): ScoredLocation[] {
  const optionsFor = (vibe: Vibe) => scored.filter((l) => l.vibeTags.includes(vibe));
  const vibes = [...profile.vibes].sort((a, b) => optionsFor(a).length - optionsFor(b).length);

  const anchors: ScoredLocation[] = [];
  for (const vibe of vibes) {
    if (anchors.some((a) => a.vibeTags.includes(vibe))) continue;
    let best: ScoredLocation | null = null;
    let bestRank = -Infinity;
    for (const loc of optionsFor(vibe)) {
      if (anchors.includes(loc)) continue;
      const rank = rankNear(loc, anchors, profile.transport, penaltyFactor);
      if (rank > bestRank) { bestRank = rank; best = loc; }
    }
    if (best) anchors.push(best);
  }
  return anchors;
}

// ── Uitleg: bloei buiten het seizoen / mager, en vibes die ontbreken ──────
function buildNotices(
  scored:   ScoredLocation[],
  selected: ScoredLocation[],
  profile:  PlannerProfile,
): PlanNotice[] {
  const notices: PlanNotice[] = [];
  const isField = (l: ScoredLocation) => l.category === "flower_field";

  const fields = scored.filter(isField);
  const wantsFlowers = profile.vibes.includes("bloemen") || selected.some(isField);
  if (wantsFlowers && fields.length > 0) {
    if (isOffSeason(fields)) {
      notices.push({ key: "off_season" });
    } else if (!selected.some((l) => isField(l) && (l.bloom_status === "peak" || l.bloom_status === "blooming"))) {
      notices.push({ key: "few_bloom" });
    }
  }

  const missing = profile.vibes.filter((v) => !selected.some((l) => l.vibeTags.includes(v)));
  const noTime      = missing.filter((v) => scored.some((l) => l.vibeTags.includes(v)));
  const unavailable = missing.filter((v) => !noTime.includes(v));
  if (noTime.length)      notices.push({ key: "vibe_no_time",     vibes: noTime });
  if (unavailable.length) notices.push({ key: "vibe_unavailable", vibes: unavailable });

  // Wensen ("Houd rekening met") laten te weinig plekken over: te weinig stops,
  // of een dag die veel korter is dan de gekozen tijd
  const shortDay = routeMinutes(selected, profile.transport) < BUDGET_MINUTES[profile.time] * NEEDS_SHORT_DAY;
  if (profile.needs?.length && (selected.length < MIN_STOPS || shortDay)) notices.push({ key: "needs_few" });

  return notices;
}

// Instellingen voor een routevariant
type RouteOptions = {
  /** Vermenigvuldigt de afstandsstraf; hoger = compactere route. */
  penaltyFactor?: number;
  /** Extra scorepunten per locatie (bv. voor rust). */
  bonus?: (loc: ScoredLocation) => number;
};

// ── Hoofd-functie: bouw optimale dagroute ─────────────────────────────────
export function buildOptimalRoute(
  scoredIn: ScoredLocation[],
  profile: PlannerProfile,
  options: RouteOptions = {},
): DayPlan {
  const budget = BUDGET_MINUTES[profile.time];
  const penaltyFactor = options.penaltyFactor ?? 1;
  const bonus = options.bonus;
  const scored = bonus ? scoredIn.map((l) => ({ ...l, score: l.score + bonus(l) })) : scoredIn;
  // Afgelegen plekken (geen enkele andere plek binnen het budget te halen) leveren
  // een route van één stop op; die doen niet mee (tenzij er niets anders is)
  const reachable = scored.filter((loc) =>
    scored.some((other) => other !== loc && routeMinutes([loc, other], profile.transport) <= budget),
  );
  const pool = reachable.length ? reachable : scored;

  // 1. Ankers: elke gekozen vibe minstens één keer
  let selected = orderStops(pickVibeAnchors(pool, profile, penaltyFactor));

  // Past het niet in het budget, laat dan het anker vallen dat de meeste tijd kost
  while (selected.length > 1 && routeMinutes(selected, profile.transport) > budget) {
    let bestRoute = selected;
    let bestMin = Infinity;
    for (let i = 0; i < selected.length; i++) {
      const route = orderStops(selected.filter((_, k) => k !== i));
      const min = routeMinutes(route, profile.transport);
      if (min < bestMin) { bestMin = min; bestRoute = route; }
    }
    selected = bestRoute;
  }

  // 2. Aanvullen met de beste stops in de buurt, binnen het tijdsbudget
  //    (max 2 per dorp voor variatie)
  const perVillage: Record<string, number> = {};
  for (const loc of selected) {
    const v = nearestVillage(loc.latitude, loc.longitude);
    perVillage[v] = (perVillage[v] ?? 0) + 1;
  }
  function fill(maxPerVillage: number) {
    const rejected = new Set<string>();
    while (selected.length < MAX_STOPS) {
      let next: ScoredLocation | null = null;
      let nextRank = -Infinity;
      for (const loc of pool) {
        if (rejected.has(loc.id) || selected.includes(loc)) continue;
        if (loc.category === "food" && selected.filter(isFood).length >= MAX_FOOD_STOPS[profile.time]) continue;
        if ((perVillage[nearestVillage(loc.latitude, loc.longitude)] ?? 0) >= maxPerVillage) continue;
        const rank = rankNear(loc, selected, profile.transport, penaltyFactor);
        if (rank > nextRank) { nextRank = rank; next = loc; }
      }
      if (!next) break;

      const route = orderStops([...selected, next]);
      if (routeMinutes(route, profile.transport) <= budget) {
        selected = route;
        const v = nearestVillage(next.latitude, next.longitude);
        perVillage[v] = (perVillage[v] ?? 0) + 1;
      } else {
        rejected.add(next.id);
      }
    }
  }

  fill(MAX_STOPS_PER_VILLAGE);
  // Te mager (weinig plekken, of alles in één dorp): variatie mag dan wijken
  if (selected.length < MIN_STOPS) fill(Infinity);

  // Eetstop rond het middaguur
  selected = placeLunch(selected, profile, budget);

  // 3. Uitleg bij de uitkomst
  const notices = buildNotices(scored, selected, profile);

  // 5. Bouw tijdblokken (start om 09:00)
  const START_HOUR_MIN = 0; // t.o.v. 09:00
  let cursor = START_HOUR_MIN;
  let totalKm = 0;
  let prevStop: PlannedStop | null = null;

  const stops: PlannedStop[] = selected.map((loc) => {
    const travel = prevStop
      ? travelMinutes(
          { lat: prevStop.lat, lng: prevStop.lng },
          { lat: loc.latitude, lng: loc.longitude },
          profile.transport,
        )
      : 0;
    cursor += travel;
    if (prevStop) totalKm += roadKm({ lat: prevStop.lat, lng: prevStop.lng }, { lat: loc.latitude, lng: loc.longitude });
    const stop: PlannedStop = {
      id:          loc.id,
      name:        loc.title,
      slug:        loc.slug,
      lat:         loc.latitude,
      lng:         loc.longitude,
      category:    loc.category ?? "flower_field",
      image_url:   loc.image_url,
      bloom_status: loc.bloom_status,
      access_type: loc.access_type,
      crowd_score: loc.crowd_score,
      photo_score: loc.photo_score,
      startMin:    cursor,
      durationMin: loc.avgVisitMin,
      reasons:     loc.reasons,
    };
    cursor += loc.avgVisitMin;
    prevStop = stop;
    return stop;
  });

  return {
    profile,
    stops,
    totalMin: cursor,
    distanceKm: Math.round(totalKm * 10) / 10,
    notices,
    generatedAt: new Date().toISOString(),
  };
}

// ── Varianten: dezelfde keuzes, andere afweging ───────────────────────────
// Rust: drukte 1 (heel rustig) → +0,15, 3 → 0, 5 (zeer druk) → -0,15
const quietBonus = (loc: ScoredLocation) =>
  loc.crowd_score == null ? 0 : ((3 - loc.crowd_score) / 2) * 0.15;

/**
 * Aanbevolen route plus varianten om uit te kiezen: compacter (minder
 * onderweg) en rustiger. Een variant met precies dezelfde stops als een
 * eerdere valt weg.
 */
export function buildRouteVariants(scored: ScoredLocation[], profile: PlannerProfile): RouteVariant[] {
  const candidates: RouteVariant[] = [
    { id: "recommended", plan: buildOptimalRoute(scored, profile) },
    { id: "compact",     plan: buildOptimalRoute(scored, profile, { penaltyFactor: 5 }) },
    { id: "quiet",       plan: buildOptimalRoute(scored, profile, { bonus: quietBonus }) },
  ];
  const seen = new Set<string>();
  return candidates.filter((v) => {
    if (!v.plan.stops.length) return v.id === "recommended";
    const key = v.plan.stops.map((s) => s.id).sort().join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
