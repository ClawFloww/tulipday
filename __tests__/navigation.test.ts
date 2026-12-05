/**
 * Tests voor lib/navigation (geometrie, afslagen, voortgang langs de route).
 *
 * Kritiekheid: HOOG
 * - Afslagen uit de eigen routelijn bepalen wat de gebruiker hoort en ziet.
 * - trackFix bepaalt resterende afstand en wanneer er wordt herberekend;
 *   één GPS-uitschieter mag geen herberekening starten.
 */

import { afterEach, describe, it, expect, vi } from "vitest";
import { buildLine, pointAt, project, distanceM, type LngLat } from "@/lib/navigation/geometry";
import { deriveManeuvers, fromOsrmSteps, nextManeuverIndex, roundDistance } from "@/lib/navigation/maneuvers";
import { fetchOsrmRoute } from "@/lib/navigation/osrm";
import { trackFix, initialTrackState, type TrackState } from "@/lib/navigation/tracker";
import { blendedSpeed, initialPace, updatePace } from "@/lib/navigation/pace";

// ~1 m in graden rond Lisse
const LAT = 52.26, LNG = 4.55;
const DLAT = 1 / 111_320;
const DLNG = 1 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const at = (eastM: number, northM: number): LngLat => [LNG + eastM * DLNG, LAT + northM * DLAT];

// 200 m noord, dan 200 m oost (rechtsaf), dan 200 m noord (linksaf)
const zigzag = buildLine([at(0, 0), at(0, 200), at(200, 200), at(200, 400)]);

describe("geometry", () => {
  it("meet de lengte langs de lijn", () => {
    expect(zigzag.length).toBeGreaterThan(599);
    expect(zigzag.length).toBeLessThan(601);
  });

  it("pointAt en project zijn elkaars omgekeerde", () => {
    const p = pointAt(zigzag, 300);
    const proj = project(zigzag, p)!;
    expect(proj.along).toBeCloseTo(300, 0);
    expect(proj.offset).toBeLessThan(0.5);
  });

  it("project meet de afstand tot de lijn", () => {
    const proj = project(zigzag, at(10, 100))!;
    expect(proj.offset).toBeCloseTo(10, 0);
    expect(proj.along).toBeCloseTo(100, 0);
  });
});

describe("deriveManeuvers", () => {
  it("vindt rechtsaf en linksaf op de juiste plek", () => {
    const m = deriveManeuvers(zigzag);
    expect(m.map((x) => x.kind)).toEqual(["depart", "right", "left", "arrive"]);
    expect(m[1].along).toBeCloseTo(200, 0);
    expect(m[2].along).toBeCloseTo(400, 0);
  });

  it("ziet een flauwe bocht niet als afslag", () => {
    const curve: LngLat[] = [];
    for (let i = 0; i <= 20; i++) curve.push(at(i * i * 0.2, i * 20)); // buigt langzaam naar rechts
    const m = deriveManeuvers(buildLine(curve));
    expect(m.map((x) => x.kind)).toEqual(["depart", "arrive"]);
  });

  it("voegt een afslag die over een paar punten is getekend samen", () => {
    const line = buildLine([at(0, 0), at(0, 100), at(3, 106), at(8, 108), at(100, 108)]);
    const m = deriveManeuvers(line);
    expect(m.map((x) => x.kind)).toEqual(["depart", "right", "arrive"]);
  });

  it("laat een kort S-bochtje weg", () => {
    const line = buildLine([at(0, 0), at(0, 100), at(8, 104), at(8, 200)]);
    expect(deriveManeuvers(line).map((x) => x.kind)).toEqual(["depart", "arrive"]);
  });
});

describe("fromOsrmSteps", () => {
  it("neemt straatnamen over en laat tussentijdse aankomsten weg", () => {
    const steps = [
      { name: "Heereweg", distance: 200, maneuver: { type: "depart", location: at(0, 0) } },
      { name: "Stationsweg", distance: 100, maneuver: { type: "turn", modifier: "right", location: at(0, 200) } },
      { name: "", distance: 0, maneuver: { type: "arrive", location: at(100, 200) } },
      { name: "Stationsweg", distance: 100, maneuver: { type: "depart", location: at(100, 200) } },
      { name: "Kanaalstraat", distance: 200, maneuver: { type: "turn", modifier: "left", location: at(200, 200) } },
      { name: "", distance: 0, maneuver: { type: "arrive", location: at(200, 400) } },
    ];
    const m = fromOsrmSteps(zigzag, steps);
    expect(m.map((x) => x.kind)).toEqual(["depart", "right", "left", "arrive"]);
    expect(m[1].street).toBe("Stationsweg");
    expect(m[2].along).toBeCloseTo(400, 0);
  });
});

describe("nextManeuverIndex", () => {
  it("geeft de eerstvolgende afslag na de huidige plek", () => {
    const m = deriveManeuvers(zigzag);
    expect(nextManeuverIndex(m, 0)).toBe(1);
    expect(nextManeuverIndex(m, 250)).toBe(2);
    expect(nextManeuverIndex(m, 590)).toBe(3);
  });
});

describe("roundDistance", () => {
  it("rondt af zoals een navigatie-app", () => {
    expect(roundDistance(43)).toEqual({ value: 40, unit: "m" });
    expect(roundDistance(230)).toEqual({ value: 250, unit: "m" });
    expect(roundDistance(1260)).toEqual({ value: 1.3, unit: "km" });
  });
});

describe("trackFix", () => {
  it("volgt de voortgang langs de route", () => {
    const r = trackFix(zigzag, at(4, 150), 10, initialTrackState)!;
    expect(r.onRoute).toBe(true);
    expect(r.along).toBeCloseTo(150, 0);
  });

  /** Volgt eerst op de route bij 150 m en geeft dan dezelfde fix een paar keer. */
  const offSeries = (pos: LngLat, accuracy: number, course: number | null, times = 3) => {
    let state: TrackState = trackFix(zigzag, at(0, 150), 10, initialTrackState, 0)!.state;
    return Array.from({ length: times }, () => {
      const r = trackFix(zigzag, pos, accuracy, state, course)!;
      state = r.state;
      return r;
    });
  };

  it("herberekent pas na twee fixes ver van de route", () => {
    const results = offSeries(at(-60, 160), 10, null);
    expect(results.map((r) => r.offRoute)).toEqual([false, true, true]);
    expect(results[2].state.along).toBeCloseTo(150, 0); // voortgang blijft op de laatste plek op de route
  });

  it("negeert een onnauwkeurige uitschieter", () => {
    const results = offSeries(at(-40, 150), 120, null, 5);
    expect(results.every((r) => r.state.offCount === 0)).toBe(true);
  });

  it("telt een fix binnen de GPS-onnauwkeurigheid niet mee", () => {
    // 40 m naast de route, maar de fix kan 45 m ernaast zitten
    const results = offSeries(at(-40, 150), 45, null);
    expect(results.some((r) => r.offRoute)).toBe(false);
  });

  it("ziet aan de koers al na 20 m dat je een andere kant op gaat", () => {
    // Route gaat naar het noorden, jij naar het westen
    const results = offSeries(at(-20, 150), 8, 270);
    expect(results.map((r) => r.offRoute)).toEqual([false, true, true]);
  });

  it("ziet een gemiste afslag aan de koers", () => {
    // Route slaat bij 200 m rechtsaf (oost), jij rijdt rechtdoor naar het noorden
    let state: TrackState = trackFix(zigzag, at(0, 190), 8, initialTrackState, 0)!.state;
    const r1 = trackFix(zigzag, at(0, 217), 8, state, 0)!;
    state = r1.state;
    const r2 = trackFix(zigzag, at(0, 222), 8, state, 0)!;
    expect([r1.offRoute, r2.offRoute]).toEqual([false, true]);
  });

  it("geen vals alarm op een parallel pad in dezelfde richting", () => {
    const results = offSeries(at(-20, 150), 8, 5, 5);
    expect(results.some((r) => r.offRoute)).toBe(false);
  });

  it("gebruikt de koers niet bij slechte GPS", () => {
    const results = offSeries(at(-20, 150), 40, 270, 5);
    expect(results.some((r) => r.offRoute)).toBe(false);
  });

  it("één afwijkende koers tussendoor start niets", () => {
    let state: TrackState = trackFix(zigzag, at(0, 150), 8, initialTrackState, 0)!.state;
    const courses = [270, 0, 270, 0];
    const off = courses.map((c) => {
      const r = trackFix(zigzag, at(-20, 150), 8, state, c)!;
      state = r.state;
      return r.offRoute;
    });
    expect(off.some(Boolean)).toBe(false);
  });

  it("springt bij een rondje niet naar de finish", () => {
    const loop = buildLine([at(0, 0), at(0, 300), at(300, 300), at(300, 0), at(0, 2)]);
    const first = trackFix(loop, at(0, 5), 10, initialTrackState)!;
    expect(first.along).toBeLessThan(20);
    // en aan het eind van het rondje wel richting finish
    let state = first.state;
    for (const along of [400, 700, 1000, 1150]) state = trackFix(loop, pointAt(loop, along), 10, state)!.state;
    expect(state.along!).toBeGreaterThan(1100);
    expect(distanceM(pointAt(loop, state.along!), at(50, 2))).toBeLessThan(10);
  });
});

describe("trackFix: voorzichtige voortgang", () => {
  // Heen en terug over (bijna) hetzelfde pad: 300 m noord, dan 5 m ernaast terug
  const outAndBack = buildLine([at(0, 0), at(0, 300), at(5, 300), at(5, 0)]);

  it("schuift niet op bij een onnauwkeurige fix", () => {
    const s1 = trackFix(zigzag, at(0, 100), 8, initialTrackState, 0, 0)!.state;
    const r = trackFix(zigzag, at(0, 160), 80, s1, 0, 1000)!;
    expect(r.along).toBeCloseTo(100, 0);
    expect(r.state.offCount).toBe(0);
  });

  it("springt niet verder vooruit dan je in die tijd kunt komen", () => {
    const s1 = trackFix(zigzag, at(0, 100), 8, initialTrackState, 0, 0)!.state;
    // Na 1 s ligt de fix ineens 400 m verder langs de route
    const r = trackFix(zigzag, at(200, 300), 8, s1, 0, 1000)!;
    expect(r.along).toBeLessThan(200);
    // Na een GPS-gat van 30 s kan het wel
    const later = trackFix(zigzag, at(200, 300), 8, s1, 0, 30_000)!;
    expect(later.along).toBeCloseTo(500, 0);
  });

  it("valt niet terug door GPS-ruis vlak na een afslag", () => {
    const s1 = trackFix(zigzag, at(20, 200), 8, initialTrackState, 90, 0)!.state;
    expect(s1.along).toBeCloseTo(220, 0);
    const r = trackFix(zigzag, at(8, 200), 8, s1, null, 1000)!;
    expect(r.along).toBeCloseTo(220, 0);
    const m = deriveManeuvers(zigzag);
    expect(m[nextManeuverIndex(m, r.along)].kind).toBe("left");
  });

  it("gaat wel terug als je echt bent omgekeerd", () => {
    const s1 = trackFix(zigzag, at(0, 150), 8, initialTrackState, 0, 0)!.state;
    const r = trackFix(zigzag, at(0, 130), 8, s1, 180, 5000)!;
    expect(r.along).toBeCloseTo(130, 0);
  });

  it("kiest bij heen-en-terug het stuk dat jouw kant op loopt", () => {
    let state = trackFix(outAndBack, at(0, 100), 8, initialTrackState, 0)!.state;
    // Fix ligt net iets dichter bij het terugpad, maar je fietst naar het noorden
    state = trackFix(outAndBack, at(3.5, 150), 8, state, 0)!.state;
    expect(state.along!).toBeCloseTo(150, 0);
    // Zonder rijrichting zou het terugpad (along ≈ 455) winnen
    expect(project(outAndBack, at(3.5, 150), 60, 700)!.along).toBeGreaterThan(400);
  });
});

describe("fetchOsrmRoute", () => {
  afterEach(() => vi.unstubAllGlobals());

  const okResponse = () => ({
    ok: true,
    json: async () => ({ routes: [{ duration: 60, geometry: { coordinates: [at(0, 0), at(0, 100)] }, legs: [{ steps: [] }] }] }),
  });

  it("geeft de rijrichting mee voor het startpunt", async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const r = await fetchOsrmRoute([at(0, 0), at(0, 100)], "bike", 92.4);
    expect(r).not.toBeNull();
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain("&bearings=92,60;");
    expect(url.endsWith("bearings=92,60;")).toBe(true);
  });

  it("zonder richting geen bearings", async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    await fetchOsrmRoute([at(0, 0), at(0, 100)], "walk");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).not.toContain("bearings");
  });
});

describe("trackFix: herstel en stilstand", () => {
  // Rondje: 300 m noord, 300 m oost, terug naar zuid, en dan vlak langs het begin
  const loop = buildLine([at(0, 0), at(0, 300), at(300, 300), at(300, 0), at(10, 0), at(10, 300)]);

  it("begint niet op een onnauwkeurige eerste fix", () => {
    expect(trackFix(zigzag, at(0, 100), 80, initialTrackState)).toBeNull();
    expect(trackFix(zigzag, at(0, 100), 10, initialTrackState)).not.toBeNull();
  });

  it("één fix die verkeerd zegt hoe nauwkeurig hij is, zet de voortgang niet terug", () => {
    // Stap 950 m op het rondje (op het laatste stuk, vlak naast het begin)
    let state = trackFix(loop, pointAt(loop, 940), 6, initialTrackState, null, 0)!.state;
    state = { ...state, along: 940 };
    state = trackFix(loop, pointAt(loop, 950), 6, state, 0, 1000)!.state;
    // Uitschieter: 10 m opzij, precies op het begin van het rondje, nauwkeurigheid 6 m
    const r = trackFix(loop, at(0, 120), 6, state, 0, 2000)!;
    expect(r.along).toBeGreaterThan(940);
  });

  it("herstelt als de voortgang ernaast zat", () => {
    // Voortgang staat (verkeerd) op 400, je bent echt op 150 en rijdt naar het noorden
    let state: TrackState = { along: 400, offCount: 0, at: 0, misfit: 0 };
    const alongs: number[] = [];
    for (let k = 0; k < 6; k++) {
      const r = trackFix(zigzag, at(0, 150 + k * 5), 6, state, 0, (k + 1) * 1000)!;
      state = r.state; alongs.push(r.along);
    }
    expect(alongs[0]).toBeGreaterThanOrEqual(350); // één fix is niet genoeg
    expect(alongs[alongs.length - 1]).toBeCloseTo(175, -1);
  });

  it("zoekt na een paar fixes de hele route af als de voortgang ver weg zat", () => {
    let state: TrackState = { along: 700, offCount: 0, at: 0, misfit: 0 }; // op het stuk naar het zuiden
    let r = trackFix(loop, at(0, 100), 6, state, 0, 1000)!;
    for (let k = 1; k < 8; k++) { state = r.state; r = trackFix(loop, at(0, 100 + k * 5), 6, state, 0, (k + 1) * 1000)!; }
    expect(r.along).toBeLessThan(200);
  });

  it("stilstaan laat het bereik niet groeien", () => {
    // 60 s stil bij 100 m; daarna één fix bij een stuk dat 400 m verderop langskomt
    let state = trackFix(zigzag, at(0, 100), 6, initialTrackState, 0, 0)!.state;
    for (let k = 1; k <= 60; k++) state = trackFix(zigzag, at(0, 100), 6, state, null, k * 1000)!.state;
    const r = trackFix(zigzag, at(190, 210), 6, state, null, 61_000)!;
    expect(r.along).toBeLessThan(200);
  });
});

describe("pace", () => {
  const BIKE_MOVING = 2;
  const ride = (speeds: number[], start = initialPace, t0 = 0) =>
    speeds.reduce((p, v, i) => updatePace(p, v, t0 + i * 1000, BIKE_MOVING), start);

  it("begint met de planning en stuurt geleidelijk bij", () => {
    expect(blendedSpeed(4.2, initialPace)).toBe(4.2);
    const after1min = ride(Array(60).fill(6));
    const after10min = ride(Array(600).fill(6));
    expect(blendedSpeed(4.2, after1min)).toBeGreaterThan(4.2);
    expect(blendedSpeed(4.2, after1min)).toBeLessThan(blendedSpeed(4.2, after10min));
    // De planning blijft meetellen
    expect(blendedSpeed(4.2, after10min)).toBeLessThan(6);
    expect(blendedSpeed(4.2, after10min)).toBeGreaterThan(5.3);
  });

  it("telt een stoplicht mee, een lange pauze niet", () => {
    const base = ride(Array(300).fill(5));
    const light = ride(Array(30).fill(0), base, 300_000);
    expect(light.speed!).toBeLessThan(base.speed!);
    const pause = ride(Array(600).fill(0), base, 300_000);
    // Alleen de eerste minuut stilstand telt
    expect(pause.measuredS - base.measuredS).toBeLessThanOrEqual(61);
    expect(pause.speed!).toBeGreaterThan(base.speed! * 0.5);
  });

  it("slaat een gat zonder fixes over", () => {
    const p1 = updatePace(initialPace, 5, 0, BIKE_MOVING);
    const p2 = updatePace(p1, 5, 60_000, BIKE_MOVING);
    expect(p2.measuredS).toBe(0);
  });
});
