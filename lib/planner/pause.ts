// Pauzevoorstel voor kinderen ("Tijd voor de kids?") — ontwerp 2026-12-08-planner-rekening-mee-design.md
// Halverwege de dagroute een speelplek of kinderbelevenis vlak langs de route; de gebruiker kiest.

import { distanceKm } from "@/lib/geo";
import { isClosedAllDay } from "@/lib/openingHours";
import { DETOUR_FACTOR, travelMinutes } from "./routeOptimizer";
import { isOutOfSeason, meetsNeeds, PACE_VISIT_FACTOR } from "./scoring";
import type { DayPlan, LocationCandidate, PlannedStop } from "./types";

/** Pauze na de eerste stop die eindigt op of na zoveel minuten. */
export const PAUSE_AFTER_MIN = 60;
/** Alleen bij een dag langer dan dit. */
export const PAUSE_MIN_DAY_MIN = 90;
/** Maximale omweg (minuten reizen extra) voor een pauzeplek. */
export const PAUSE_MAX_DETOUR_MIN = 10;
/** Bezoektijd van een pauze vóór het tempo. */
export const PAUSE_VISIT_MIN = 20;

/** "play" = speeltuin (label playground), "experience" = overige kinderplek. */
export type PauseKind = "play" | "experience";

export interface PauseOption {
  kind:        PauseKind;
  location:    LocationCandidate;
  /** Extra reistijd t.o.v. rechtstreeks naar de volgende stop. */
  detourMin:   number;
  durationMin: number;
  /** Zoveel later eindigt de dag met deze pauze. */
  extraMin:    number;
}

export interface PauseSuggestion {
  /** De pauze komt na plan.stops[afterIndex]. */
  afterIndex: number;
  options:    PauseOption[];
}

const point = (s: { lat: number; lng: number }) => ({ lat: s.lat, lng: s.lng });

/**
 * Stelt een pauze voor kinderen voor, of null: alleen met de wens "kids", een dag
 * langer dan PAUSE_MIN_DAY_MIN, geen kinderplek als stop direct ervoor of erna,
 * en een kinderplek binnen PAUSE_MAX_DETOUR_MIN omweg.
 * Per soort (speeltuin / belevenis) de plek met de kleinste omweg.
 */
export function suggestPause(
  plan: DayPlan,
  locations: LocationCandidate[],
  date: Date = new Date(),
): PauseSuggestion | null {
  const { profile, stops } = plan;
  const needs = profile.needs ?? [];
  if (!needs.includes("kids") || plan.totalMin <= PAUSE_MIN_DAY_MIN || stops.length < 2) return null;

  // Na de eerste stop die na ±een uur eindigt, en nooit na de laatste
  const afterIndex = stops.findIndex((s) => s.startMin + s.durationMin >= PAUSE_AFTER_MIN);
  if (afterIndex < 0 || afterIndex >= stops.length - 1) return null;
  const prev = stops[afterIndex];
  const next = stops[afterIndex + 1];
  // Is de stop ervoor of erna al een kinderplek, dan is een extra pauze dubbelop
  const kidsIds = new Set(locations.filter((l) => (l.tags ?? []).includes("kids")).map((l) => l.id));
  if (kidsIds.has(prev.id) || kidsIds.has(next.id)) return null;
  const direct = travelMinutes(point(prev), point(next), profile.transport);
  const durationMin = Math.max(5, Math.round((PAUSE_VISIT_MIN * PACE_VISIT_FACTOR[profile.pace]) / 5) * 5);

  const inRoute = new Set(stops.map((s) => s.id));
  const best: Partial<Record<PauseKind, PauseOption>> = {};
  for (const loc of locations) {
    const tags = loc.tags ?? [];
    if (!tags.includes("kids") || inRoute.has(loc.id)) continue;
    // Een must-see (Keukenhof, de Bloemencorso) is een bestemming of evenement, geen korte pauze
    if (tags.includes("iconic")) continue;
    if (!meetsNeeds(loc, needs) || isClosedAllDay(loc.opening_hours, date) || isOutOfSeason(loc, date)) continue;
    const here = { lat: loc.latitude, lng: loc.longitude };
    const detourMin = travelMinutes(point(prev), here, profile.transport)
      + travelMinutes(here, point(next), profile.transport) - direct;
    if (detourMin > PAUSE_MAX_DETOUR_MIN) continue;
    const kind: PauseKind = tags.includes("playground") ? "play" : "experience";
    const current = best[kind];
    if (!current || detourMin < current.detourMin) {
      best[kind] = { kind, location: loc, detourMin, durationMin, extraMin: Math.max(0, detourMin) + durationMin };
    }
  }

  const options = [best.play, best.experience].filter((o): o is PauseOption => !!o);
  return options.length ? { afterIndex, options } : null;
}

/**
 * Voegt de gekozen pauze in na plan.stops[afterIndex] en schuift de tijden erna op.
 * Mag de dag langer maken dan het tijdsbudget: de gebruiker koos er zelf voor.
 */
export function insertPause(plan: DayPlan, afterIndex: number, option: PauseOption): DayPlan {
  const { transport } = plan.profile;
  const prev = plan.stops[afterIndex];
  const next = plan.stops[afterIndex + 1];
  if (!prev || !next) return plan;

  const loc = option.location;
  const here = { lat: loc.latitude, lng: loc.longitude };
  const startMin = prev.startMin + prev.durationMin + travelMinutes(point(prev), here, transport);
  const pause: PlannedStop = {
    id:           loc.id,
    name:         loc.title,
    slug:         loc.slug,
    lat:          loc.latitude,
    lng:          loc.longitude,
    category:     loc.category ?? "attraction",
    image_url:    loc.image_url,
    bloom_status: loc.bloom_status,
    access_type:  loc.access_type,
    crowd_score:  loc.crowd_score,
    photo_score:  loc.photo_score,
    startMin,
    durationMin:  option.durationMin,
    reasons:      ["reason_kids"],
  };

  const nextStart = startMin + option.durationMin + travelMinutes(here, point(next), transport);
  const shift = nextStart - next.startMin;
  const roadKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    distanceKm(a.lat, a.lng, b.lat, b.lng) * DETOUR_FACTOR;
  const extraKm = roadKm(point(prev), here) + roadKm(here, point(next)) - roadKm(point(prev), point(next));

  return {
    ...plan,
    stops: [
      ...plan.stops.slice(0, afterIndex + 1),
      pause,
      ...plan.stops.slice(afterIndex + 1).map((s) => ({ ...s, startMin: s.startMin + shift })),
    ],
    totalMin:   plan.totalMin + shift,
    distanceKm: Math.round((plan.distanceKm + extraKm) * 10) / 10,
  };
}
