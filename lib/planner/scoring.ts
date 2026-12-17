// Scoring engine — berekent een score per locatie op basis van het plannerprofield
// Gewichten: bloom 0.30 | interest 0.25 | group 0.20 | accessibility 0.10 | uniqueness 0.15

import { isPeakSoon } from "@/lib/bloomForecast";
import { isBloomSeason } from "@/lib/bloomStatus";
import { isHiddenOutsideCorso } from "@/lib/corsoData";
import { isClosedAllDay } from "@/lib/openingHours";
import type { LocationTag } from "@/lib/types";
import type { LocationCandidate, Need, PlannerProfile, ScoredLocation, Vibe } from "./types";

// Geen bestemming op zich
const EXCLUDED_CATEGORIES = ["parking", "bike_rental"];

/** Komt een locatie in aanmerking voor een dagroute op deze dag? */
export function isCandidate(loc: LocationCandidate, date: Date = new Date()): boolean {
  if (EXCLUDED_CATEGORIES.includes(loc.category ?? "")) return false;
  // Speeltuinen alleen als pauzevoorstel, nooit als gewone stop
  if ((loc.tags ?? []).includes("playground")) return false;
  // Horeca/attractie die vandaag de hele dag dicht is
  if (isClosedAllDay(loc.opening_hours, date)) return false;
  if (isOutOfSeason(loc, date)) return false;
  return true;
}

/**
 * Voorjaarsplek om te bezoeken (Keukenhof, Corso, pluktuinen) buiten februari t/m mei.
 * Velden langs de weg blijven: buiten het seizoen laat de route zien waar ze liggen.
 * Ook plekken met `corso_only` buiten de corso-periode, en `single_day` (één dag per
 * jaar, datum niet bekend in de app) altijd.
 */
export function isOutOfSeason(loc: LocationCandidate, date: Date = new Date()): boolean {
  if ((loc.tags ?? []).includes("single_day")) return true;
  if (loc.access_type === "roadside_only") return false;
  return ((loc.tags ?? []).includes("spring_only") && !isBloomSeason(date)) || isHiddenOutsideCorso(loc.tags, date);
}

/**
 * Past een locatie bij de wensen uit "Houd rekening met"? Harde filters.
 * - free: gratis (horeca mag: je betaalt wat je eet, geen entree)
 * - dog: alles behalve plekken met no_dogs; vanaf de weg kan altijd
 * - accessible: vanaf de weg te zien, of drempelvrij gelabeld
 * - kids: geen filter
 */
export function meetsNeeds(loc: LocationCandidate, needs: Need[] = []): boolean {
  const tags = loc.tags ?? [];
  const roadside = loc.access_type === "roadside_only";
  if (needs.includes("free") && !tags.includes("free") && loc.category !== "food") return false;
  if (needs.includes("dog") && tags.includes("no_dogs") && !roadside) return false;
  if (needs.includes("accessible") && !roadside && !tags.includes("step_free")) return false;
  return true;
}

/**
 * Buiten het bollenseizoen: er zijn velden, maar geen enkel veld heeft een
 * bloeistatus (die wordt elk jaar op 1 juni leeggemaakt).
 */
export function isOffSeason(locations: Pick<LocationCandidate, "category" | "bloom_status">[]): boolean {
  const fields = locations.filter((l) => l.category === "flower_field");
  return fields.length > 0 && !fields.some((l) => l.bloom_status);
}

// Kale velden buiten het seizoen: minder aantrekkelijk dan horeca en attracties
const OFF_SEASON_FIELD_FACTOR = 0.7;

// ── Gemiddelde bezoektijd per categorie (minuten) ─────────────────────────
const AVG_VISIT_MINUTES: Record<string, number> = {
  flower_field: 25,
  photo_spot:   20,
  attraction:   45,
  heritage:     35,
  food:         50,
  bike_rental:  10,
};

// Korte route (2 uur): kortere bezoeken (koffie i.p.v. lunch, korte stop bij
// een attractie), zodat alle gekozen onderwerpen in de route passen
const SHORT_VISIT_MINUTES: Record<string, number> = {
  flower_field: 15,
  photo_spot:   10,
  attraction:   30,
  heritage:     20,
  food:         30,
  bike_rental:  10,
};

// Tempo: rustig blijft langer op een plek, actief korter
export const PACE_VISIT_FACTOR: Record<PlannerProfile["pace"], number> = {
  relaxed: 1.25,
  normal:  1,
  active:  0.8,
};

// ── Vibe-tags per categorie ───────────────────────────────────────────────
const CATEGORY_VIBE_TAGS: Record<string, Vibe[]> = {
  flower_field: ["bloemen", "natuur", "fotografie"],
  photo_spot:   ["fotografie", "natuur"],
  attraction:   ["cultuur"],
  heritage:     ["cultuur"],
  food:         ["eten"],
  bike_rental:  [],
};

// Labels die er een vibe bij geven. Horeca blijft "eten": een strandtent is geen natuurstop.
const TAG_VIBES: Partial<Record<LocationTag, Vibe>> = {
  nature:     "natuur",
  beach:      "natuur",
  culture:    "cultuur",
  history:    "cultuur",
  photogenic: "fotografie",
};

function vibeTagsFor(loc: LocationCandidate): Vibe[] {
  const vibes = [...(CATEGORY_VIBE_TAGS[loc.category ?? ""] ?? [])];
  if (loc.category === "food") return vibes;
  for (const tag of loc.tags ?? []) {
    const vibe = TAG_VIBES[tag];
    if (vibe && !vibes.includes(vibe)) vibes.push(vibe);
  }
  return vibes;
}

// ── Bloom-score op basis van status ──────────────────────────────────────
// DB-waarden: 'early' | 'blooming' | 'peak' | 'ending' | null
function bloomScore(status: string | null): number {
  switch (status) {
    case "peak":    return 1.0;
    case "blooming":return 0.8;
    case "early":   return 0.5;
    case "ending":  return 0.3;
    default:        return 0.2; // onbekend / geen bloei
  }
}

// ── Interest-score: overlap van vibe-tags met gebruikersvoorkeur ──────────
function interestScore(vibeTags: Vibe[], profile: PlannerProfile): number {
  if (!profile.vibes.length || !vibeTags.length) return 0.4;
  const hits = vibeTags.filter((v) => profile.vibes.includes(v)).length;
  return Math.min(hits / profile.vibes.length, 1.0);
}

// ── Groep-geschiktheid ────────────────────────────────────────────────────
function groupScore(category: string | null, tags: LocationTag[], group: PlannerProfile["group"]): number {
  const cat = category ?? "";
  switch (group) {
    case "family":
      // Kindvriendelijk gelabeld gaat voor; een museum zonder dat label minder
      if (tags.includes("kids"))  return 1.0;
      if (cat === "flower_field") return 0.9;
      if (cat === "attraction")   return 0.6;
      if (cat === "food")         return 0.7;
      return 0.5;
    case "couple":
      if (cat === "flower_field") return 1.0;
      if (cat === "photo_spot")   return 0.9;
      if (cat === "food")         return 0.8;
      return 0.6;
    case "friends":
      if (cat === "food")         return 0.9;
      if (cat === "attraction")   return 0.8;
      if (cat === "photo_spot")   return 0.7;
      return 0.6;
    case "solo":
      if (cat === "photo_spot")   return 1.0;
      if (cat === "flower_field") return 0.8;
      return 0.6;
    default:
      return 0.6;
  }
}

// ── Toegankelijkheidsscore ────────────────────────────────────────────────
function accessibilityScore(accessType: string | null, group: PlannerProfile["group"]): number {
  const isPublic = accessType === "public_access";
  // Families en mindervalide reizigers scoren publiek hoog
  if (group === "family") return isPublic ? 1.0 : 0.4;
  return isPublic ? 0.8 : 0.5;
}

// ── Uniekheids-score uit photo_score (schaal 1-5 → 0-1); must-see telt vol ─
function uniquenessScore(photoScore: number | null, tags: LocationTag[]): number {
  if (tags.includes("iconic")) return 1.0;
  if (photoScore === null) return 0.5;
  return Math.min(photoScore / 5, 1.0);
}

// ── Publieksgerichte reden-zinnen (NL) ────────────────────────────────────
function buildReasons(
  loc: LocationCandidate,
  profile: PlannerProfile,
  vibeTags: Vibe[],
  offSeason: boolean,
): string[] {
  const reasons: string[] = [];
  const cat = loc.category ?? "";
  // Een kaal veld is geen reden om te gaan (de melding bovenaan legt het uit)
  const bareField = offSeason && cat === "flower_field";

  // Vibe-match
  const hits = vibeTags.filter((v) => profile.vibes.includes(v));
  if (hits.includes("fotografie"))  reasons.push("reason_photo");
  if (hits.includes("bloemen") && !bareField) reasons.push("reason_flowers");
  if (hits.includes("natuur"))      reasons.push("reason_nature");
  // Kinderplek zonder cultuurlabel (kinderboerderij, reuzenrad): wel een stop bij "cultuur", maar geen bezienswaardigheid
  const tags = loc.tags ?? [];
  const kidsOnly = tags.includes("kids") && !tags.some((tag) => tag === "culture" || tag === "history" || tag === "iconic");
  if (hits.includes("cultuur") && !kidsOnly) reasons.push("reason_culture");
  if (hits.includes("eten"))        reasons.push("reason_food");

  // Groep
  const kids = tags.includes("kids") || cat === "flower_field";
  if (profile.group === "family" && kids && !bareField) reasons.push("reason_kids");
  if (profile.group === "couple"  && cat === "photo_spot")  reasons.push("reason_romantic");

  // Uniciteit: mooi én rustig (bloei en toegang staan als eigen badge bij de stop)
  if ((loc.photo_score ?? 0) >= 4 && (loc.crowd_score ?? 5) <= 2) reasons.push("reason_unique");

  return reasons.slice(0, 3); // max 3 redenen tonen
}

// ── Hoofd-scorefunctie ─────────────────────────────────────────────────────
export function scoreLocation(
  loc: LocationCandidate,
  profile: PlannerProfile,
  offSeason = false,
): ScoredLocation {
  const tags = loc.tags ?? [];
  const vibeTags = vibeTagsFor(loc);
  const accessible = loc.access_type === "public_access";
  const baseVisitMin = profile.time === "2h"
    ? SHORT_VISIT_MINUTES[loc.category ?? ""] ?? 20
    : AVG_VISIT_MINUTES[loc.category ?? ""] ?? 30;
  // Afgerond op 5 minuten, voor nette tijdblokken
  const avgVisitMin = Math.max(5, Math.round((baseVisitMin * PACE_VISIT_FACTOR[profile.pace]) / 5) * 5);

  // Verwacht vandaag/morgen in de piek telt bijna als een gemelde piek (die blijft het hoogst)
  const bScore = isPeakSoon(loc.forecast) ? Math.max(bloomScore(loc.bloom_status), 0.9) : bloomScore(loc.bloom_status);
  const iScore = interestScore(vibeTags, profile);
  const gScore = groupScore(loc.category, tags, profile.group);
  const aScore = accessibilityScore(loc.access_type, profile.group);
  const uScore = uniquenessScore(loc.photo_score, tags);

  const base =
    0.30 * bScore +
    0.25 * iScore +
    0.20 * gScore +
    0.10 * aScore +
    0.15 * uScore;
  // Buiten het seizoen tellen velden en voorjaarsplekken (Keukenhof, corso) minder
  const springOnly = loc.category === "flower_field" || tags.includes("spring_only");
  const score = offSeason && springOnly ? base * OFF_SEASON_FIELD_FACTOR : base;

  const reasons = buildReasons(loc, profile, vibeTags, offSeason);

  return {
    ...loc,
    score,
    reasons,
    vibeTags,
    accessible,
    avgVisitMin,
  };
}
