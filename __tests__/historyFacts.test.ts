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

function fact(id: string, [lng, lat]: LngLat, radius_m: number): HistoryFact {
  return { id, slug: id, latitude: lat, longitude: lng, radius_m, year_label: null, title: { nl: id }, body: { nl: id } };
}

const near  = fact("near", at(0, 100), 300);
const wide  = fact("wide", at(0, 500), 1500);
const far   = fact("far", at(0, 5000), 400);
const facts = [wide, near, far];

describe("pickHistoryFact", () => {
  it("kiest het dichtstbijzijnde weetje binnen zijn straal", () => {
    expect(pickHistoryFact(facts, at(0, 0), 10, new Set(), null, 0)?.id).toBe("near");
  });

  it("slaat al getoonde weetjes over", () => {
    expect(pickHistoryFact(facts, at(0, 0), 10, new Set(["near"]), null, 0)?.id).toBe("wide");
  });

  it("niets buiten de straal", () => {
    expect(pickHistoryFact([far], at(0, 0), 10, new Set(), null, 0)).toBeNull();
  });

  it("wacht de afkoeltijd na het vorige weetje af", () => {
    expect(pickHistoryFact(facts, at(0, 0), 10, new Set(), 0, HISTORY_COOLDOWN_MS - 1)).toBeNull();
    expect(pickHistoryFact(facts, at(0, 0), 10, new Set(), 0, HISTORY_COOLDOWN_MS)?.id).toBe("near");
  });

  it("geen weetje bij slechte GPS", () => {
    expect(pickHistoryFact(facts, at(0, 0), 200, new Set(), null, 0)).toBeNull();
    expect(pickHistoryFact(facts, at(0, 0), null, new Set(), null, 0)?.id).toBe("near");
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
