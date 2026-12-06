/**
 * Tests voor lib/navigation/history (historische weetjes onderweg).
 *
 * Kritiekheid: MIDDEL
 * - Een weetje mag maar één keer komen, niet te vaak, en niet bij slechte GPS.
 */

import { describe, it, expect } from "vitest";
import { buildLine, type LngLat } from "@/lib/navigation/geometry";
import {
  HISTORY_COOLDOWN_MS, lineBounds, localizedText, pickHistoryFact, type HistoryFact,
} from "@/lib/navigation/history";

const LAT = 52.26, LNG = 4.55;
const DLAT = 1 / 111_320;
const DLNG = 1 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const at = (eastM: number, northM: number): LngLat => [LNG + eastM * DLNG, LAT + northM * DLAT];

function fact(id: string, kind: "place" | "area", [lng, lat]: LngLat, radius_m: number): HistoryFact {
  return { id, slug: id, kind, latitude: lat, longitude: lng, radius_m, year_label: null, title: { nl: id }, body: { nl: id } };
}

// Route 2 km recht naar het noorden
const line = buildLine([at(0, 0), at(0, 2000)]);
const onRoute = (along: number) => ({ line, along });

const ruin    = fact("ruin", "place", at(100, 600), 300);   // 100 m naast de route, 600 m vooruit
const castle  = fact("castle", "place", at(-50, 300), 300); // dichterbij langs de route
const distant = fact("distant", "place", at(500, 500), 300); // te ver van de route
const village = fact("village", "area", at(0, 0), 1500);

describe("pickHistoryFact", () => {
  it("kiest de eerstvolgende plek vóór je langs de route", () => {
    const r = pickHistoryFact([ruin, castle, village], at(0, 0), onRoute(0), 800, 10, new Set(), null, 0);
    expect(r?.fact.id).toBe("castle");
    expect(r?.along).toBeCloseTo(300, 0);
  });

  it("niet te vroeg: plek verder dan de vooruitkijkafstand", () => {
    expect(pickHistoryFact([ruin], at(0, 0), onRoute(0), 300, 10, new Set(), null, 0)).toBeNull();
    expect(pickHistoryFact([ruin], at(0, 350), onRoute(350), 300, 10, new Set(), null, 0)?.fact.id).toBe("ruin");
  });

  it("niet voor een plek die al achter je ligt", () => {
    expect(pickHistoryFact([castle], at(0, 400), onRoute(400), 800, 10, new Set(), null, 0)).toBeNull();
  });

  it("niet voor een plek die te ver van de route ligt", () => {
    expect(pickHistoryFact([distant], at(0, 300), onRoute(300), 800, 10, new Set(), null, 0)).toBeNull();
  });

  it("plekken alleen op de hoofdroute; gebieden altijd", () => {
    expect(pickHistoryFact([castle], at(0, 0), null, 800, 10, new Set(), null, 0)).toBeNull();
    expect(pickHistoryFact([castle, village], at(0, 0), null, 800, 10, new Set(), null, 0)?.fact.id).toBe("village");
  });

  it("een plek gaat vóór een gebied", () => {
    expect(pickHistoryFact([village, castle], at(0, 0), onRoute(0), 800, 10, new Set(), null, 0)?.fact.id).toBe("castle");
  });

  it("slaat al getoonde weetjes over", () => {
    expect(pickHistoryFact([castle, village], at(0, 0), onRoute(0), 800, 10, new Set(["castle"]), null, 0)?.fact.id).toBe("village");
  });

  it("wacht de afkoeltijd na het vorige weetje af", () => {
    expect(pickHistoryFact([village], at(0, 0), null, 800, 10, new Set(), 0, HISTORY_COOLDOWN_MS - 1)).toBeNull();
    expect(pickHistoryFact([village], at(0, 0), null, 800, 10, new Set(), 0, HISTORY_COOLDOWN_MS)?.fact.id).toBe("village");
  });

  it("geen weetje bij slechte GPS", () => {
    expect(pickHistoryFact([village], at(0, 0), null, 800, 200, new Set(), null, 0)).toBeNull();
    expect(pickHistoryFact([village], at(0, 0), null, 800, null, new Set(), null, 0)?.fact.id).toBe("village");
  });
});

describe("localizedText", () => {
  it("valt terug op Nederlands en daarna Engels", () => {
    expect(localizedText({ nl: "Hallo", en: "Hello", de: "Hallo DE" }, "de")).toBe("Hallo DE");
    expect(localizedText({ nl: "Hallo", en: "Hello" }, "zh")).toBe("Hallo");
    expect(localizedText({ en: "Hello" }, "fr")).toBe("Hello");
  });
});

describe("lineBounds", () => {
  it("legt een marge om de lijn", () => {
    const b = lineBounds(buildLine([at(0, 0), at(1000, 1000)]), 500);
    expect(b.minLat).toBeCloseTo(LAT - 500 * DLAT, 6);
    expect(b.maxLng).toBeCloseTo(LNG + 1500 * DLNG, 4);
  });
});
