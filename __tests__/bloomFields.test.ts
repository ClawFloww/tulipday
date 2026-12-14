/**
 * Tests voor lib/navigation/bloomFields (bloeiende velden op de navigatiekaart).
 *
 * Kritiekheid: MIDDEL
 * - Een veldje mag nooit over de route liggen: dan is de weg niet te lezen.
 * - Alleen velden die echt in bloei staan mogen verschijnen.
 */

import { describe, it, expect } from "vitest";
import { bloomStrength, nextBloomField, placeBloomFields, type BloomFieldInput } from "@/lib/navigation/bloomFields";
import { buildLine, distanceM, project, type LngLat } from "@/lib/navigation/geometry";

const LAT = 52.26, LNG = 4.55;
const DLAT = 1 / 111_320;
const DLNG = 1 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const at = (eastM: number, northM: number): LngLat => [LNG + eastM * DLNG, LAT + northM * DLAT];

const north = buildLine([at(0, 0), at(0, 1000)]);
const field = (id: string, [lng, lat]: LngLat, status: BloomFieldInput["status"] = "peak"): BloomFieldInput =>
  ({ id, name: id, lng, lat, status });

describe("placeBloomFields", () => {
  it("toont alleen velden in bloei", () => {
    const placed = placeBloomFields([
      field("peak", at(20, 100)), field("blooming", at(20, 300), "blooming"),
      field("early", at(20, 500), "early"), field("ending", at(20, 700), "ending"), field("leeg", at(20, 900), null),
    ], north);
    expect(placed.map((f) => f.id).sort()).toEqual(["blooming", "peak"]);
  });

  it("geeft een veld in volle bloei meer tulpen dan een veld dat begint", () => {
    const [a, b] = placeBloomFields([field("p", at(20, 100)), field("b", at(20, 600), "blooming")], north);
    expect(a.density).toBeGreaterThan(b.density);
  });

  it("laat velden ver van de route weg", () => {
    expect(placeBloomFields([field("ver", at(400, 500))], north)).toEqual([]);
  });

  it("legt het veld aan de kant van de weg waar het punt ligt", () => {
    const [east] = placeBloomFields([field("o", at(30, 500))], north);
    const [west] = placeBloomFields([field("w", at(-30, 500))], north);
    expect(east.center[0]).toBeGreaterThan(LNG);
    expect(west.center[0]).toBeLessThan(LNG);
  });

  it("houdt het veld vrij van de route, ook als het punt op de weg ligt", () => {
    const [f] = placeBloomFields([field("op", at(1, 500))], north);
    for (const c of [...f.ground, ...f.beds.flatMap((b) => b.ring)]) {
      expect(project(north, c)!.offset).toBeGreaterThan(5);
    }
  });

  it("ligt niet over de route in een bocht", () => {
    const bend = buildLine([at(0, 0), at(0, 200), at(200, 200)]);
    for (const p of [at(5, 190), at(-5, 195), at(25, 175), at(0, 200)]) {
      const placed = placeBloomFields([field("bocht", p)], bend);
      expect(placed).toHaveLength(1);
      // Randen dicht bemonsteren: een hoek kan vrij liggen terwijl een zijde de weg kruist
      const ring = placed[0].ground;
      for (let i = 1; i < ring.length; i++) {
        for (let k = 0; k <= 20; k++) {
          const c: LngLat = [0, 1].map((d) => ring[i - 1][d] + (ring[i][d] - ring[i - 1][d]) * (k / 20)) as LngLat;
          expect(project(bend, c)!.offset).toBeGreaterThan(5);
        }
      }
    }
  });

  it("tekent velden op dezelfde plek één keer, met de mooiste status", () => {
    const placed = placeBloomFields([field("a", at(20, 500), "blooming"), field("b", at(20, 500), "peak")], north);
    expect(placed.map((f) => f.id)).toEqual(["b"]);
  });
});

describe("schaal (auto is verder uitgezoomd)", () => {
  it("maakt het veld groter met evenveel bedden en tulpen, nog steeds vrij van de route", () => {
    const [a] = placeBloomFields([field("f", at(30, 500))], north);
    const [b] = placeBloomFields([field("f", at(30, 500))], north, 1.6);
    expect(b.radius / a.radius).toBeCloseTo(1.6, 1);
    expect(b.beds.length).toBe(a.beds.length);
    expect(b.tulips.length).toBe(a.tulips.length);
    expect(b.scale).toBe(1.6);
    for (const c of b.ground) expect(project(north, c)!.offset).toBeGreaterThan(5);
  });
});

describe("bloomStrength", () => {
  const [f] = placeBloomFields([field("f", at(30, 500))], north);

  it("loopt op van niets naar volledig als je dichterbij komt", () => {
    const s = [0, 150, 250, 350, 450, 500].map((n) => bloomStrength(f, at(0, n), 400));
    expect(s[0]).toBe(0);
    expect(s[s.length - 1]).toBe(1);
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeGreaterThanOrEqual(s[i - 1]);
  });

  it("vervaagt weer nadat je voorbij bent", () => {
    expect(bloomStrength(f, at(0, 800), 400)).toBeLessThan(0.5);
  });
});

describe("nextBloomField", () => {
  const placed = placeBloomFields([field("een", at(30, 300)), field("twee", at(30, 700))], north);

  it("kiest het dichtstbijzijnde veld vóór je binnen de afstand", () => {
    expect(nextBloomField(placed, 150, 200, new Set())?.field.id).toBe("een");
    expect(nextBloomField(placed, 50, 200, new Set())).toBeNull();
  });

  it("slaat gemelde en gepasseerde velden over", () => {
    expect(nextBloomField(placed, 150, 200, new Set(["een"]))).toBeNull();
    expect(nextBloomField(placed, 310, 200, new Set())).toBeNull();
  });

  describe("route die twee keer langs het veld komt", () => {
    // Heen op 80 m van het veld, ver weg keren, terug op 20 m
    const loop = buildLine([at(0, 0), at(0, 1000), at(60, 1000), at(60, 0)]);
    const twice = placeBloomFields([field("f", at(80, 400))], loop);

    it("meldt het veld al bij de eerste keer", () => {
      const next = nextBloomField(twice, 250, 200, new Set());
      expect(next?.field.id).toBe("f");
      expect(next?.ahead).toBeCloseTo(150, 0);
    });

    it("meldt het op de terugweg aan wie pas na de eerste keer begon", () => {
      expect(nextBloomField(twice, 450, 200, new Set())).toBeNull();
      expect(nextBloomField(twice, 1500, 200, new Set())?.ahead).toBeCloseTo(160, 0);
    });

    it("meldt het niet nog eens op de terugweg", () => {
      expect(nextBloomField(twice, 1500, 200, new Set(["f"]))).toBeNull();
    });
  });
});

it("een veld ligt dicht bij zijn echte punt", () => {
  const p = at(40, 500);
  const [f] = placeBloomFields([field("f", p)], north);
  expect(distanceM(f.center, p)).toBeLessThan(40);
});
