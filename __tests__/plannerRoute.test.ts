/**
 * Tests voor lib/planner (scoring + routeOptimizer)
 *
 * Kritiekheid: HOOG
 * - Elke aangevinkte vibe moet in de gegenereerde dagroute terugkomen.
 * - Totale reis- + bezoektijd blijft binnen het gekozen tijdsbudget.
 * - Te voet geen sprongen tussen ver uiteen gelegen dorpen.
 * - Bij vibe "bloemen" krijgt een bloemenveld in volle bloei voorrang.
 */

import { describe, it, expect } from "vitest";
import { isCandidate, isOffSeason, meetsNeeds, scoreLocation } from "@/lib/planner/scoring";
import { buildOptimalRoute, buildRouteVariants, travelMinutes, DETOUR_FACTOR, PARKING_MIN, TRAVEL_MIN_PER_KM } from "@/lib/planner/routeOptimizer";
import type { LocationCandidate, PlannerProfile, Vibe } from "@/lib/planner/types";

let n = 0;
function loc(category: string, lat: number, lng: number, extra: Partial<LocationCandidate> = {}): LocationCandidate {
  n++;
  return {
    id: `loc-${n}`, title: `${category} ${n}`, slug: null,
    latitude: lat, longitude: lng, category,
    bloom_status: null, access_type: "public_access", photo_score: 3, crowd_score: null, image_url: null, opening_hours: null,
    ...extra,
  };
}

// Veel bloemenvelden in bloei rond Lisse en Hillegom; weinig horeca en cultuur.
// Zonder vibe-ankers verdringen de velden alle andere categorieën.
const LOCATIONS: LocationCandidate[] = [
  ...Array.from({ length: 12 }, (_, i) =>
    loc("flower_field", 52.25 + i * 0.004, 4.55 + (i % 4) * 0.004, { bloom_status: "peak", photo_score: 5 })),
  ...Array.from({ length: 8 }, (_, i) =>
    loc("flower_field", 52.29 + i * 0.003, 4.575 + (i % 3) * 0.003, { bloom_status: "blooming", photo_score: 4 })),
  loc("photo_spot", 52.262, 4.561),
  loc("attraction", 52.271, 4.546), // Keukenhof-gebied
  loc("attraction", 52.228, 4.522), // Sassenheim
  loc("food", 52.258, 4.558),       // Lisse
  loc("food", 52.237, 4.441, { access_type: null }), // Noordwijk, ver weg
];

function plan(profile: Partial<PlannerProfile>) {
  const full: PlannerProfile = {
    group: "couple", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal", ...profile,
  };
  const scored = LOCATIONS.map((l) => scoreLocation(l, full));
  return { profile: full, scored, result: buildOptimalRoute(scored, full) };
}

const VIBE_CATEGORIES: Record<Vibe, string[]> = {
  bloemen:    ["flower_field"],
  fotografie: ["flower_field", "photo_spot"],
  cultuur:    ["attraction"],
  eten:       ["food"],
  natuur:     ["flower_field", "photo_spot"],
};

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

describe("buildOptimalRoute — vibe-dekking", () => {
  const cases: { vibes: Vibe[]; time: PlannerProfile["time"]; transport: PlannerProfile["transport"] }[] = [
    { vibes: ["bloemen", "cultuur", "eten"],                         time: "full", transport: "cycling" },
    { vibes: ["bloemen", "fotografie", "cultuur", "eten", "natuur"], time: "full", transport: "cycling" },
    { vibes: ["eten", "cultuur"],                                    time: "half", transport: "walking" },
    { vibes: ["bloemen", "fotografie", "cultuur", "eten", "natuur"], time: "half", transport: "car" },
    // Korte route: kortere bezoektijden zodat alles toch past
    { vibes: ["bloemen", "fotografie", "cultuur", "eten", "natuur"], time: "2h",   transport: "walking" },
  ];

  for (const { vibes, time, transport } of cases) {
    it(`dekt ${vibes.join(", ")} (${time}, ${transport})`, () => {
      const { result } = plan({ vibes, time, transport });
      const categories = new Set(result.stops.map((s) => s.category));
      for (const vibe of vibes) {
        expect(VIBE_CATEGORIES[vibe].some((c) => categories.has(c)), `vibe ${vibe}`).toBe(true);
      }
    });
  }
});

describe("buildOptimalRoute — acceptatiecriteria", () => {
  it("blijft binnen het tijdsbudget", () => {
    for (const time of ["2h", "half", "full"] as const) {
      for (const transport of ["walking", "cycling", "car"] as const) {
        const { result } = plan({ vibes: ["bloemen", "cultuur", "eten"], time, transport });
        const budget = { "2h": 120, half: 240, full: 420 }[time];
        expect(result.totalMin, `${time} ${transport}`).toBeLessThanOrEqual(budget);
      }
    }
  });

  it("maakt te voet geen sprongen tussen ver uiteen gelegen dorpen", () => {
    const { result } = plan({ vibes: ["bloemen", "cultuur", "eten"], time: "full", transport: "walking" });
    for (let i = 1; i < result.stops.length; i++) {
      const prev = result.stops[i - 1], cur = result.stops[i];
      expect(km(prev, cur)).toBeLessThan(5);
    }
  });

  it("geeft bij bloemen een veld in volle bloei voorrang", () => {
    const { result } = plan({ vibes: ["bloemen"], time: "2h", transport: "cycling" });
    const firstField = LOCATIONS.find((l) => l.id === result.stops.find((s) => s.category === "flower_field")?.id);
    expect(firstField?.bloom_status).toBe("peak");
  });

  it("rekent bij een korte route kortere bezoektijden", () => {
    const short = plan({ time: "2h" }).scored.find((l) => l.category === "food");
    const long  = plan({ time: "full" }).scored.find((l) => l.category === "food");
    expect(short?.avgVisitMin).toBe(30);
    expect(long?.avgVisitMin).toBe(50);
  });

  it("rekent bij rustig tempo langere en bij actief tempo kortere bezoektijden", () => {
    const visit = (pace: PlannerProfile["pace"]) =>
      plan({ time: "full", pace }).scored.find((l) => l.category === "attraction")?.avgVisitMin;
    expect(visit("relaxed")).toBe(55); // 45 × 1,25 → afgerond op 5
    expect(visit("normal")).toBe(45);
    expect(visit("active")).toBe(35);  // 45 × 0,8
  });

  it("reistijd tussen stops volgt het snelheidsprofiel", () => {
    expect(TRAVEL_MIN_PER_KM).toEqual({ walking: 12, cycling: 4, car: 2 });
  });

  it("rekent reistijd over de weg, met parkeertijd voor de auto", () => {
    const a = { lat: 52.25, lng: 4.55 };
    const b = { lat: 52.26, lng: 4.55 }; // ~1,11 km hemelsbreed
    const road = km(a, b) * DETOUR_FACTOR;
    expect(travelMinutes(a, b, "walking")).toBe(Math.round(road * 12));
    expect(travelMinutes(a, b, "car")).toBe(Math.round(road * 2) + PARKING_MIN.car);
  });

  it("geeft de afstand van eerste tot laatste stop over de weg", () => {
    const { result } = plan({ vibes: ["bloemen", "cultuur", "eten"], time: "full", transport: "cycling" });
    let expected = 0;
    for (let i = 1; i < result.stops.length; i++) expected += km(result.stops[i - 1], result.stops[i]) * DETOUR_FACTOR;
    expect(result.distanceKm).toBeCloseTo(expected, 0);
    expect(result.distanceKm).toBeGreaterThan(0);
  });

  it("telt reistijd en bezoektijd samen op tot de totale tijd", () => {
    const { result, profile } = plan({ vibes: ["bloemen", "eten"], time: "half", transport: "car" });
    let total = 0;
    result.stops.forEach((s, i) => {
      if (i > 0) total += travelMinutes(result.stops[i - 1], s, profile.transport);
      total += s.durationMin;
    });
    expect(result.totalMin).toBe(total);
  });
});

function planWith(locations: LocationCandidate[], profile: Partial<PlannerProfile>) {
  const full: PlannerProfile = {
    group: "couple", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal", ...profile,
  };
  return buildOptimalRoute(locations.map((l) => scoreLocation(l, full)), full);
}

describe("buildOptimalRoute — altijd een goede uitkomst", () => {
  it("geeft geen meldingen als alles goed past", () => {
    expect(plan({ vibes: ["bloemen", "cultuur"], time: "full", transport: "cycling" }).result.notices).toEqual([]);
  });

  it("meldt buiten het seizoen dat er niets bloeit", () => {
    const fields = Array.from({ length: 5 }, (_, i) => loc("flower_field", 52.25 + i * 0.004, 4.55));
    expect(planWith(fields, {}).notices).toEqual([{ key: "off_season" }]);
  });

  it("meldt als er geen veld in volle bloei in de route zit", () => {
    const fields = Array.from({ length: 5 }, (_, i) => loc("flower_field", 52.25 + i * 0.004, 4.55, { bloom_status: "ending" }));
    expect(planWith(fields, {}).notices).toEqual([{ key: "few_bloom" }]);
  });

  it("meldt een vibe zonder enige plek als niet beschikbaar", () => {
    const fields = Array.from({ length: 3 }, (_, i) => loc("flower_field", 52.25 + i * 0.004, 4.55, { bloom_status: "peak" }));
    expect(planWith(fields, { vibes: ["bloemen", "cultuur"] }).notices)
      .toEqual([{ key: "vibe_unavailable", vibes: ["cultuur"] }]);
  });

  it("meldt een vibe die niet in de tijd past", () => {
    const fields = Array.from({ length: 3 }, (_, i) => loc("flower_field", 52.258 + i * 0.002, 4.558, { bloom_status: "peak" }));
    const farFood = loc("food", 52.237, 4.441); // Noordwijk, ~8 km lopen
    const result = planWith([...fields, farFood], { vibes: ["bloemen", "eten"], time: "2h", transport: "walking" });
    expect(result.stops.some((s) => s.category === "food")).toBe(false);
    expect(result.notices).toContainEqual({ key: "vibe_no_time", vibes: ["eten"] });
  });

  it("vult aan tot minstens 3 stops, ook als alles in één dorp ligt", () => {
    const fields = Array.from({ length: 4 }, (_, i) => loc("flower_field", 52.258 + i * 0.001, 4.558, { bloom_status: "peak" }));
    expect(planWith(fields, { time: "half" }).stops.length).toBeGreaterThanOrEqual(3);
  });
});

describe("isCandidate", () => {
  const monday = new Date(2026, 11, 7); // maandag

  it("laat parkeerplaatsen en fietsverhuur weg", () => {
    expect(isCandidate(loc("parking", 52.25, 4.55), monday)).toBe(false);
    expect(isCandidate(loc("bike_rental", 52.25, 4.55), monday)).toBe(false);
  });

  it("laat plekken weg die vandaag de hele dag dicht zijn", () => {
    const closedMon = loc("food", 52.25, 4.55, { opening_hours: { mon: null, tue: ["10:00", "17:00"] } });
    expect(isCandidate(closedMon, monday)).toBe(false);
    expect(isCandidate(closedMon, new Date(2026, 11, 8))).toBe(true);
  });

  it("houdt plekken zonder openingstijden", () => {
    expect(isCandidate(loc("attraction", 52.25, 4.55), monday)).toBe(true);
  });

  it("laat voorjaarsplekken buiten februari t/m mei weg", () => {
    const keukenhof = loc("attraction", 52.27, 4.55, { tags: ["iconic", "spring_only"] });
    expect(isCandidate(keukenhof, monday)).toBe(false);              // december
    expect(isCandidate(keukenhof, new Date(2026, 3, 15))).toBe(true); // april
    expect(isCandidate(keukenhof, new Date(2026, 5, 1))).toBe(false); // juni
  });

  it("laat een plek die maar één dag per jaar open is altijd weg", () => {
    const pluktuindag = loc("flower_field", 52.25, 4.55, { access_type: "public_access", tags: ["spring_only", "single_day"] });
    expect(isCandidate(pluktuindag, new Date(2026, 3, 15))).toBe(false); // april
  });

  it("houdt velden langs de weg ook buiten het seizoen", () => {
    const veld = loc("flower_field", 52.25, 4.55, { access_type: "roadside_only", tags: ["spring_only"] });
    expect(isCandidate(veld, monday)).toBe(true);
  });
});

describe("stopgegevens en fotoscore", () => {
  it("geeft bloei, toegang, drukte en fotoscore door aan elke stop", () => {
    const field = loc("flower_field", 52.25, 4.55, { bloom_status: "peak", access_type: "roadside_only", crowd_score: 2, photo_score: 4 });
    const stop = planWith([field], {}).stops[0];
    expect(stop).toMatchObject({ bloom_status: "peak", access_type: "roadside_only", crowd_score: 2, photo_score: 4 });
  });

  it("rekent fotoscore op een schaal van 1-5", () => {
    const profile: PlannerProfile = { group: "couple", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal" };
    const top = scoreLocation(loc("flower_field", 52.25, 4.55, { photo_score: 5 }), profile);
    const low = scoreLocation(loc("flower_field", 52.25, 4.55, { photo_score: 1 }), profile);
    expect(top.score - low.score).toBeCloseTo(0.15 * (5 - 1) / 5);
  });

  it("verwachte piek telt mee, maar een gemelde piek blijft het hoogst", () => {
    const profile: PlannerProfile = { group: "couple", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal" };
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
    const forecast = { location_id: "x", peak_date: today, window_start: today, window_end: today, confidence: "medium" as const };
    const expected = scoreLocation(loc("flower_field", 52.25, 4.55, { bloom_status: "blooming", forecast }), profile).score;
    const plain    = scoreLocation(loc("flower_field", 52.25, 4.55, { bloom_status: "blooming" }), profile).score;
    const peak     = scoreLocation(loc("flower_field", 52.25, 4.55, { bloom_status: "peak", forecast }), profile).score;
    const unsure   = scoreLocation(loc("flower_field", 52.25, 4.55, { bloom_status: "blooming", forecast: { ...forecast, confidence: "low" as const } }), profile).score;
    expect(expected).toBeGreaterThan(plain);
    expect(peak).toBeGreaterThan(expected);
    expect(unsure).toBe(plain);
  });

  it("noemt een plek alleen uniek als hij mooi én rustig is", () => {
    const profile: PlannerProfile = { group: "solo", time: "full", transport: "cycling", vibes: [], pace: "normal" };
    const reasons = (extra: Partial<LocationCandidate>) => scoreLocation(loc("photo_spot", 52.25, 4.55, extra), profile).reasons;
    expect(reasons({ photo_score: 5, crowd_score: 1 })).toContain("reason_unique");
    expect(reasons({ photo_score: 5, crowd_score: 4 })).not.toContain("reason_unique");
    expect(reasons({ photo_score: 2, crowd_score: 1 })).not.toContain("reason_unique");
  });
});

describe("buiten het bollenseizoen", () => {
  const profile: PlannerProfile = { group: "family", time: "full", transport: "cycling", vibes: ["bloemen", "eten"], pace: "normal" };

  it("herkent het seizoen aan de bloeistatus van de velden", () => {
    expect(isOffSeason([loc("flower_field", 52.25, 4.55), loc("food", 52.25, 4.55, { bloom_status: "peak" })])).toBe(true);
    expect(isOffSeason([loc("flower_field", 52.25, 4.55), loc("flower_field", 52.25, 4.55, { bloom_status: "early" })])).toBe(false);
    // Zonder velden valt er niets te zeggen
    expect(isOffSeason([loc("food", 52.25, 4.55)])).toBe(false);
  });

  it("geeft een kaal veld geen bloemen- of kinderreden", () => {
    const field = loc("flower_field", 52.25, 4.55);
    expect(scoreLocation(field, profile).reasons).toEqual(expect.arrayContaining(["reason_flowers", "reason_kids"]));
    const bare = scoreLocation(field, profile, true).reasons;
    expect(bare).not.toContain("reason_flowers");
    expect(bare).not.toContain("reason_kids");
  });

  it("laat velden lager scoren, andere plekken niet", () => {
    const field = loc("flower_field", 52.25, 4.55);
    const food  = loc("food", 52.25, 4.55);
    expect(scoreLocation(field, profile, true).score).toBeLessThan(scoreLocation(field, profile).score);
    expect(scoreLocation(food, profile, true).score).toBe(scoreLocation(food, profile).score);
  });

  it("kiest buiten het seizoen meer horeca tussen de velden", () => {
    // Per dorp twee velden en één horecazaak; max 2 stops per dorp
    const villages: [number, number][] = [[52.257, 4.557], [52.29, 4.58], [52.225, 4.52], [52.22, 4.485]];
    const places = villages.flatMap(([lat, lng]) => [
      loc("flower_field", lat, lng, { photo_score: 4 }),
      loc("flower_field", lat + 0.002, lng, { photo_score: 4 }),
      loc("food", lat, lng + 0.002),
    ]);
    const countFood = (offSeason: boolean) => {
      const scored = places.map((l) => scoreLocation(l, profile, offSeason));
      return buildOptimalRoute(scored, profile).stops.filter((s) => s.category === "food").length;
    };
    expect(countFood(true)).toBeGreaterThan(countFood(false));
  });
});

describe("buildRouteVariants", () => {
  const BUDGET = { "2h": 120, half: 240, full: 420 } as const;

  it("begint met de aanbevolen route, gelijk aan buildOptimalRoute", () => {
    const { profile, scored, result } = plan({ time: "half", transport: "cycling" });
    const variants = buildRouteVariants(scored, profile);
    expect(variants[0].id).toBe("recommended");
    expect(variants[0].plan.stops.map((s) => s.id)).toEqual(result.stops.map((s) => s.id));
  });

  it("geeft geen twee varianten met dezelfde stops", () => {
    const { profile, scored } = plan({ time: "full", transport: "car" });
    const keys = buildRouteVariants(scored, profile).map((v) => v.plan.stops.map((s) => s.id).sort().join("|"));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("houdt elke variant binnen het tijdsbudget en dekt de vibes", () => {
    for (const time of ["2h", "half", "full"] as const) {
      const { profile, scored } = plan({ time, transport: "cycling", vibes: ["bloemen", "eten"] });
      for (const v of buildRouteVariants(scored, profile)) {
        expect(v.plan.totalMin).toBeLessThanOrEqual(BUDGET[time]);
        expect(v.plan.stops.some((s) => s.category === "flower_field")).toBe(true);
      }
    }
  });

  it("de compacte variant is niet langer dan de aanbevolen route", () => {
    const { profile, scored } = plan({ time: "full", transport: "cycling" });
    const variants = buildRouteVariants(scored, profile);
    const compact = variants.find((v) => v.id === "compact");
    if (compact) expect(compact.plan.distanceKm).toBeLessThanOrEqual(variants[0].plan.distanceKm);
  });
});

describe("locatielabels", () => {
  const profile = (p: Partial<PlannerProfile>): PlannerProfile => ({
    group: "couple", time: "full", transport: "cycling", vibes: ["cultuur"], pace: "normal", ...p,
  });

  it("geeft vibes uit labels, maar niet aan horeca", () => {
    const molen = scoreLocation(loc("photo_spot", 52.2, 4.5, { tags: ["history", "photogenic"] }), profile({}));
    expect(molen.vibeTags).toEqual(expect.arrayContaining(["fotografie", "natuur", "cultuur"]));
    const strandtent = scoreLocation(loc("food", 52.2, 4.5, { tags: ["beach"] }), profile({}));
    expect(strandtent.vibeTags).toEqual(["eten"]);
  });

  it("zet bij een gezin kindvriendelijke plekken boven een museum", () => {
    const fam = profile({ group: "family" });
    const kinderplek = scoreLocation(loc("attraction", 52.2, 4.5, { tags: ["kids", "culture"] }), fam);
    const museum     = scoreLocation(loc("attraction", 52.2, 4.5, { tags: ["culture", "indoor"] }), fam);
    expect(kinderplek.score).toBeGreaterThan(museum.score);
    expect(kinderplek.reasons).toContain("reason_kids");
    expect(museum.reasons).not.toContain("reason_kids");
  });

  it("noemt een kinderboerderij geen culturele bezienswaardigheid", () => {
    const fam = profile({ group: "family" });
    const reasons = (tags: LocationCandidate["tags"]) => scoreLocation(loc("attraction", 52.2, 4.5, { tags }), fam).reasons;
    expect(reasons(["kids", "free"])).toEqual(["reason_kids"]);
    expect(reasons(["kids", "history"])).toContain("reason_culture");
    expect(reasons(["kids", "iconic"])).toContain("reason_culture");
    expect(reasons([])).toContain("reason_culture");
  });

  it("laat een must-see zwaarder wegen", () => {
    const gewoon = scoreLocation(loc("attraction", 52.2, 4.5, { photo_score: 3 }), profile({}));
    const iconic = scoreLocation(loc("attraction", 52.2, 4.5, { photo_score: 3, tags: ["iconic"] }), profile({}));
    expect(iconic.score).toBeGreaterThan(gewoon.score);
  });

  it("telt voorjaarsplekken buiten het seizoen minder", () => {
    const voorjaar = loc("attraction", 52.2, 4.5, { tags: ["spring_only"] });
    expect(scoreLocation(voorjaar, profile({}), true).score)
      .toBeLessThan(scoreLocation(voorjaar, profile({}), false).score);
  });
});

describe("wensen (Houd rekening met)", () => {
  const field    = loc("flower_field", 52.25, 4.55, { access_type: "roadside_only", tags: ["free"] });
  const pluktuin = loc("flower_field", 52.25, 4.55, { access_type: "public_access", tags: ["kids", "no_dogs"] });
  const museum   = loc("attraction", 52.25, 4.55, { tags: ["culture", "no_dogs"] });
  const molen    = loc("photo_spot", 52.25, 4.55, { tags: ["free", "step_free"] });
  const lunch    = loc("food", 52.25, 4.55);

  it("laat zonder wensen alles door", () => {
    for (const l of [field, pluktuin, museum, molen, lunch]) expect(meetsNeeds(l)).toBe(true);
    expect(meetsNeeds(museum, [])).toBe(true);
    expect(meetsNeeds(museum, ["kids"])).toBe(true);
  });

  it("gratis: alleen gratis plekken, horeca mag", () => {
    expect([field, pluktuin, museum, molen, lunch].map((l) => meetsNeeds(l, ["free"])))
      .toEqual([true, false, false, true, true]);
  });

  it("hond: alleen plekken met no_dogs vallen weg, vanaf de weg kan altijd", () => {
    expect([field, pluktuin, museum, molen, lunch].map((l) => meetsNeeds(l, ["dog"])))
      .toEqual([true, false, false, true, true]);
    const wegVeld = loc("flower_field", 52.25, 4.55, { access_type: "roadside_only", tags: ["no_dogs"] });
    expect(meetsNeeds(wegVeld, ["dog"])).toBe(true);
  });

  it("buggy/rolstoel: vanaf de weg of drempelvrij", () => {
    expect([field, pluktuin, museum, molen, lunch].map((l) => meetsNeeds(l, ["accessible"])))
      .toEqual([true, false, false, true, false]);
  });

  it("combineert wensen", () => {
    expect(meetsNeeds(molen, ["free", "dog", "accessible"])).toBe(true);
    expect(meetsNeeds(lunch, ["free", "dog", "accessible"])).toBe(false);
  });

  it("neemt een speeltuin nooit als gewone stop", () => {
    expect(isCandidate(loc("attraction", 52.25, 4.55, { tags: ["kids", "playground", "free"] }))).toBe(false);
  });

  it("meldt het als de wensen te weinig plekken overlaten", () => {
    const profile: PlannerProfile = {
      group: "family", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal", needs: ["accessible"],
    };
    const few = [field, molen].map((l) => scoreLocation(l, profile));
    expect(buildOptimalRoute(few, profile).notices).toContainEqual({ key: "needs_few" });
    const without = { ...profile, needs: [] };
    expect(buildOptimalRoute(few.map((l) => ({ ...l })), without).notices).not.toContainEqual({ key: "needs_few" });
  });

  it("meldt het als de wensen de dag veel korter maken dan gekozen", () => {
    const profile: PlannerProfile = {
      group: "couple", time: "full", transport: "car", vibes: ["bloemen"], pace: "normal", needs: ["accessible"],
    };
    const fields = [0, 1, 2, 3].map((i) => loc("flower_field", 52.25 + i * 0.005, 4.55, { access_type: "roadside_only" }));
    const result = buildOptimalRoute(fields.map((l) => scoreLocation(l, profile)), profile);
    expect(result.stops.length).toBeGreaterThanOrEqual(3);
    expect(result.totalMin).toBeLessThan(420 * 0.6);
    expect(result.notices).toContainEqual({ key: "needs_few" });
  });

  it("geeft geen melding als er genoeg overblijft", () => {
    const { result } = plan({ needs: ["dog"], time: "half" });
    expect(result.stops.length).toBeGreaterThanOrEqual(3);
    expect(result.notices).not.toContainEqual({ key: "needs_few" });
  });
});

describe("afgelegen plekken", () => {
  it("begint niet bij een plek waar binnen de tijd niets anders bij te halen is", () => {
    const profile: PlannerProfile = { group: "couple", time: "2h", transport: "walking", vibes: ["cultuur"], pace: "normal" };
    const verweg = loc("attraction", 52.476, 4.791, { photo_score: 5, tags: ["iconic", "history"] });
    const cluster = [0, 1, 2, 3].map((i) => loc("attraction", 52.25 + i * 0.003, 4.55, { tags: ["history"] }));
    const result = buildOptimalRoute([verweg, ...cluster].map((l) => scoreLocation(l, profile)), profile);
    expect(result.stops.map((s) => s.id)).not.toContain(verweg.id);
    expect(result.stops.length).toBeGreaterThanOrEqual(3);
  });
});

describe("lunch rond het middaguur", () => {
  // Velden op een lijn naar het noorden, de horeca aan het begin van de lijn
  const LINE: LocationCandidate[] = [
    loc("food", 52.250, 4.550),
    ...Array.from({ length: 10 }, (_, i) =>
      loc("flower_field", 52.252 + i * 0.006, 4.550, { bloom_status: "peak", photo_score: 5 })),
  ];
  const profile = (p: Partial<PlannerProfile>): PlannerProfile => ({
    group: "family", time: "full", transport: "cycling", vibes: ["bloemen", "eten"], pace: "normal", ...p,
  });
  const route = (p: Partial<PlannerProfile>) => {
    const full = profile(p);
    return buildOptimalRoute(LINE.map((l) => scoreLocation(l, full)), full);
  };
  const lunchStart = (r: ReturnType<typeof route>) => r.stops.find((s) => s.category === "food")!.startMin;

  it("zet de eetstop zo dicht mogelijk bij 12:00–13:00", () => {
    // Zonder lunchregel zou de horeca (aan het begin van de lijn) om 09:00 komen
    for (const time of ["half", "full"] as const) {
      const r = route({ time });
      const food = r.stops.findIndex((s) => s.category === "food");
      const start = r.stops[food].startMin;
      // In het venster, of (als de dag eerder eindigt) als laatste stop
      expect(start >= 180 && start <= 240 || food === r.stops.length - 1).toBe(true);
      expect(start).toBeGreaterThan(120);
    }
  });

  it("zet de eetstop in het venster als de dag lang genoeg is", () => {
    const r = route({ transport: "walking" });
    expect(r.totalMin).toBeGreaterThan(240);
    expect(lunchStart(r)).toBeGreaterThanOrEqual(180);
    expect(lunchStart(r)).toBeLessThanOrEqual(240);
  });

  it("laat een route van 2 uur met rust (dan is het koffie)", () => {
    const r = route({ time: "2h" });
    expect(lunchStart(r)).toBeLessThan(180);
  });

  it("gaat niet over het tijdsbudget, ook te voet", () => {
    for (const transport of ["walking", "cycling", "car"] as const) {
      for (const time of ["half", "full"] as const) {
        expect(route({ transport, time }).totalMin).toBeLessThanOrEqual(time === "half" ? 240 : 420);
      }
    }
  });
});

describe("eetstops per dag", () => {
  // Veel kindvriendelijke horeca, kale velden: zonder maximum vult horeca de dag
  const MANY_FOOD: LocationCandidate[] = [
    ...Array.from({ length: 8 }, (_, i) => loc("food", 52.250 + i * 0.008, 4.550 + (i % 2) * 0.01, { tags: ["kids"] })),
    ...Array.from({ length: 8 }, (_, i) => loc("flower_field", 52.252 + i * 0.008, 4.556, { photo_score: 3 })),
    loc("attraction", 52.27, 4.546, { tags: ["kids"] }),
  ];
  const route = (time: PlannerProfile["time"], transport: PlannerProfile["transport"] = "cycling") => {
    const p: PlannerProfile = { group: "family", time, transport, vibes: ["bloemen", "eten"], pace: "normal" };
    return buildOptimalRoute(MANY_FOOD.map((l) => scoreLocation(l, p, true)), p);
  };
  const foods = (r: ReturnType<typeof route>) => r.stops.filter((s) => s.category === "food");

  it("hooguit één eetstop bij 2 uur en een halve dag, twee bij een hele dag", () => {
    for (const transport of ["walking", "cycling", "car"] as const) {
      expect(foods(route("2h", transport)).length).toBeLessThanOrEqual(1);
      expect(foods(route("half", transport)).length).toBeLessThanOrEqual(1);
      expect(foods(route("full", transport)).length).toBeLessThanOrEqual(2);
    }
  });

  it("begint een halve of hele dag niet met eten", () => {
    for (const transport of ["walking", "cycling", "car"] as const) {
      for (const time of ["half", "full"] as const) {
        expect(route(time, transport).stops[0].category).not.toBe("food");
      }
    }
  });

  it("zet twee eetstops niet direct achter elkaar", () => {
    for (const transport of ["walking", "cycling", "car"] as const) {
      const st = route("full", transport).stops;
      for (let i = 1; i < st.length; i++) {
        expect(st[i].category === "food" && st[i - 1].category === "food").toBe(false);
      }
    }
  });

  it("houdt de gekozen vibe eten in de route", () => {
    expect(foods(route("full")).length).toBeGreaterThanOrEqual(1);
    expect(foods(route("half")).length).toBe(1);
  });
});
