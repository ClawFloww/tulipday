/**
 * Tests voor lib/planner/pause.ts — pauzevoorstel voor kinderen
 *
 * Kritiekheid: MIDDEL
 * - Alleen met de wens "kids", halverwege de dag en vlak langs de route.
 * - Speeltuin en belevenis als aparte keuzes.
 * - Invoegen schuift de tijden erna op en mag de dag langer maken.
 */

import { describe, it, expect } from "vitest";
import { insertPause, suggestPause, PAUSE_MAX_DETOUR_MIN } from "@/lib/planner/pause";
import { travelMinutes } from "@/lib/planner/routeOptimizer";
import type { DayPlan, LocationCandidate, PlannedStop, PlannerProfile } from "@/lib/planner/types";

const PROFILE: PlannerProfile = {
  group: "family", time: "full", transport: "cycling", vibes: ["bloemen"], pace: "normal", needs: ["kids"],
};

function stop(id: string, lat: number, lng: number, startMin: number, durationMin = 25): PlannedStop {
  return {
    id, name: id, slug: null, lat, lng, category: "flower_field", image_url: null, bloom_status: null,
    access_type: "roadside_only", crowd_score: null, photo_score: null, startMin, durationMin, reasons: [],
  };
}

// Drie stops op een rechte lijn naar het noorden; stop b eindigt na 65 minuten
const STOPS = [
  stop("a", 52.230, 4.520, 0),
  stop("b", 52.250, 4.520, 40),
  stop("c", 52.270, 4.520, 80),
];
function plan(profile: Partial<PlannerProfile> = {}, stops = STOPS): DayPlan {
  const last = stops.at(-1)!;
  return {
    profile: { ...PROFILE, ...profile }, stops, totalMin: last.startMin + last.durationMin,
    distanceKm: 5.4, notices: [], generatedAt: "2026-04-15T09:00:00.000Z",
  };
}

let n = 0;
function place(lat: number, lng: number, tags: LocationCandidate["tags"], extra: Partial<LocationCandidate> = {}): LocationCandidate {
  n++;
  return {
    id: `p-${n}`, title: `plek ${n}`, slug: null, latitude: lat, longitude: lng, category: "attraction",
    bloom_status: null, access_type: "public_access", photo_score: 3, crowd_score: null, image_url: null,
    opening_hours: null, tags, ...extra,
  };
}

const speeltuin   = place(52.260, 4.521, ["kids", "playground", "free"]);
const boerderij   = place(52.258, 4.523, ["kids", "free"]);
const verderWeg   = place(52.258, 4.700, ["kids"]);
const geenKids    = place(52.260, 4.520, ["culture"]);
const LOCATIONS = [speeltuin, boerderij, verderWeg, geenKids];

describe("suggestPause", () => {
  it("stelt na ±een uur een speeltuin en een belevenis voor", () => {
    const s = suggestPause(plan(), LOCATIONS)!;
    expect(s.afterIndex).toBe(1);
    expect(s.options.map((o) => [o.kind, o.location.id])).toEqual([
      ["play", speeltuin.id],
      ["experience", boerderij.id],
    ]);
    for (const o of s.options) {
      expect(o.detourMin).toBeLessThanOrEqual(PAUSE_MAX_DETOUR_MIN);
      expect(o.durationMin).toBe(20);
      expect(o.extraMin).toBe(Math.max(0, o.detourMin) + 20);
    }
  });

  it("niets zonder de wens kinderen", () => {
    expect(suggestPause(plan({ needs: [] }), LOCATIONS)).toBeNull();
    expect(suggestPause(plan({ needs: undefined }), LOCATIONS)).toBeNull();
  });

  it("niets bij een korte dag of als de pauze na de laatste stop zou komen", () => {
    expect(suggestPause(plan({}, [stop("a", 52.23, 4.52, 0), stop("b", 52.25, 4.52, 40, 20)]), LOCATIONS)).toBeNull();
    expect(suggestPause(plan({}, [stop("a", 52.23, 4.52, 0, 30), stop("b", 52.25, 4.52, 40, 120)]), LOCATIONS)).toBeNull();
  });

  it("niets als er geen kinderplek vlak langs de route ligt", () => {
    expect(suggestPause(plan(), [verderWeg, geenKids])).toBeNull();
  });

  it("toont alleen de soort die er is", () => {
    expect(suggestPause(plan(), [boerderij])!.options.map((o) => o.kind)).toEqual(["experience"]);
  });

  it("slaat plekken over die al in de route zitten, dicht zijn of niet bij de wensen passen", () => {
    const inRoute = plan({}, [STOPS[0], { ...STOPS[1] }, { ...STOPS[2], id: speeltuin.id }]);
    expect(suggestPause(inRoute, [speeltuin])).toBeNull();
    // 15 april 2026 is een woensdag
    const dicht = place(52.26, 4.521, ["kids", "playground"], { opening_hours: { wed: null } });
    expect(suggestPause(plan(), [dicht], new Date("2026-04-15T10:00:00"))).toBeNull();
    expect(suggestPause(plan(), [dicht], new Date("2026-04-16T10:00:00"))).not.toBeNull();
    const voorjaar = place(52.258, 4.523, ["kids", "spring_only"]);
    expect(suggestPause(plan(), [voorjaar], new Date("2026-12-09T10:00:00"))).toBeNull();
    expect(suggestPause(plan(), [voorjaar], new Date("2026-04-15T10:00:00"))).not.toBeNull();
    const eenDag = place(52.258, 4.523, ["kids", "spring_only", "single_day"]);
    expect(suggestPause(plan(), [eenDag], new Date("2026-04-15T10:00:00"))).toBeNull();
    const geenHonden = place(52.258, 4.523, ["kids", "no_dogs"]);
    expect(suggestPause(plan({ needs: ["kids", "dog"] }), [geenHonden])).toBeNull();
  });

  it("niets als de stop ervoor of erna al een kinderplek is", () => {
    const boerderijStop = place(52.250, 4.520, ["kids"], { id: "b" });
    expect(suggestPause(plan(), [...LOCATIONS, boerderijStop])).toBeNull();
    const volgende = place(52.270, 4.520, ["kids"], { id: "c" });
    expect(suggestPause(plan(), [...LOCATIONS, volgende])).toBeNull();
    // Een kinderplek verderop in de route telt niet
    const eerste = place(52.230, 4.520, ["kids"], { id: "a" });
    expect(suggestPause(plan(), [...LOCATIONS, eerste])).not.toBeNull();
  });

  it("stelt geen must-see als pauze voor (Keukenhof, Bloemencorso)", () => {
    const corso = place(52.258, 4.523, ["kids", "iconic", "free", "spring_only"]);
    expect(suggestPause(plan(), [corso])).toBeNull();
  });

  it("past de bezoektijd aan het tempo aan", () => {
    expect(suggestPause(plan({ pace: "relaxed" }), [speeltuin])!.options[0].durationMin).toBe(25);
  });
});

describe("insertPause", () => {
  it("voegt de pauze in en schuift de stops erna op", () => {
    const p = plan();
    const s = suggestPause(p, LOCATIONS)!;
    const option = s.options[0];
    const result = insertPause(p, s.afterIndex, option);

    expect(result.stops.map((x) => x.id)).toEqual(["a", "b", speeltuin.id, "c"]);
    const pause = result.stops[2];
    const b = STOPS[1];
    expect(pause.startMin).toBe(b.startMin + b.durationMin + travelMinutes(b, { lat: speeltuin.latitude, lng: speeltuin.longitude }, "cycling"));
    expect(pause.durationMin).toBe(20);
    expect(pause.reasons).toEqual(["reason_kids"]);
    expect(result.stops[3].startMin).toBe(pause.startMin + 20 + travelMinutes({ lat: speeltuin.latitude, lng: speeltuin.longitude }, STOPS[2], "cycling"));
    expect(result.totalMin - p.totalMin).toBe(result.stops[3].startMin - STOPS[2].startMin);
    expect(result.distanceKm).toBeGreaterThanOrEqual(p.distanceKm);
    // Het origineel blijft ongewijzigd
    expect(p.stops).toHaveLength(3);
  });

  it("mag de dag langer maken dan het tijdsbudget", () => {
    const krap = plan({ time: "2h" });
    const s = suggestPause(krap, LOCATIONS)!;
    expect(insertPause(krap, s.afterIndex, s.options[0]).totalMin).toBeGreaterThan(krap.totalMin);
  });
});
