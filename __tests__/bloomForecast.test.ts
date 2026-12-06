/**
 * Tests voor lib/bloomForecast.ts
 *
 * Kritiekheid: MIDDEN
 * - De voorspelling stuurt de kaartfilter "Deze week op z'n mooist" en de
 *   plannerscore. Verkeerde datumrekening of weging toont velden in de
 *   verkeerde week.
 */

import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import {
  addDays, daysBetween, flowerKind, forecastForLocation, forecastLabel, isBestThisWeek, isPeakSoon,
  peakDateFromTemps, weatherPeaks, type BloomForecast,
} from "@/lib/bloomForecast";

const YEAR = 2027;
const normalPeaks = weatherPeaks([], YEAR);

function forecast(partial: Partial<BloomForecast> = {}): BloomForecast {
  return {
    location_id: "a", peak_date: "2027-04-18", window_start: "2027-04-15", window_end: "2027-04-21",
    confidence: "medium", ...partial,
  };
}

describe("datumhulp", () => {
  it("telt dagen over maandgrenzen en zomertijd heen", () => {
    expect(addDays("2027-03-30", 3)).toBe("2027-04-02");
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
    expect(addDays("2027-04-02", -3)).toBe("2027-03-30");
  });
});

describe("flowerKind", () => {
  it("herkent hyacint en narcis, de rest is tulp", () => {
    expect(flowerKind("hyacinth")).toBe("hyacinth");
    expect(flowerKind("Narcissus")).toBe("narcissus");
    expect(flowerKind("mixed")).toBe("tulip");
    expect(flowerKind(null)).toBe("tulip");
  });
});

describe("graaddagen", () => {
  it("geeft in een normaal jaar de bekende piekdata", () => {
    expect(normalPeaks.narcissus).toBe("2027-03-27");
    expect(normalPeaks.hyacinth).toBe("2027-04-07");
    expect(normalPeaks.tulip).toBe("2027-04-17");
  });

  it("schuift naar voren bij een warme maart", () => {
    const warm = Array.from({ length: 31 }, (_, i) => ({ date: addDays("2027-03-01", i), mean: 11 }));
    expect(peakDateFromTemps(warm, 500, YEAR) < normalPeaks.tulip).toBe(true);
  });

  it("telt vorst niet negatief", () => {
    const frost = Array.from({ length: 28 }, (_, i) => ({ date: addDays("2027-02-01", i), mean: -5 }));
    const zero  = Array.from({ length: 28 }, (_, i) => ({ date: addDays("2027-02-01", i), mean: 0 }));
    expect(peakDateFromTemps(frost, 500, YEAR)).toBe(peakDateFromTemps(zero, 500, YEAR));
  });
});

describe("forecastForLocation", () => {
  const today = "2027-04-10";
  const base = { locationId: "a", flowerType: "tulip", weatherPeak: normalPeaks, today };

  it("zonder meldingen: weerdatum, lage betrouwbaarheid", () => {
    const f = forecastForLocation({ ...base, reports: [] });
    expect(f.peak_date).toBe("2027-04-17");
    expect(f.window_start).toBe("2027-04-14");
    expect(f.window_end).toBe("2027-04-20");
    expect(f.confidence).toBe("low");
  });

  it("twee piekmeldingen op het veld trekken de datum naar voren", () => {
    const reports = [
      { phase: "peak", created_at: "2027-04-09T10:00:00Z", distanceKm: 0 },
      { phase: "peak", created_at: "2027-04-10T10:00:00Z", distanceKm: 0 },
    ];
    const f = forecastForLocation({ ...base, reports });
    expect(f.confidence).toBe("high");
    expect(daysBetween(f.peak_date, "2027-04-17")).toBeGreaterThan(3);
  });

  it("een melding in de buurt telt minder en geeft medium", () => {
    const near = forecastForLocation({ ...base, reports: [{ phase: "peak", created_at: "2027-04-10T10:00:00Z", distanceKm: 1.5 }] });
    const own  = forecastForLocation({ ...base, reports: [{ phase: "peak", created_at: "2027-04-10T10:00:00Z", distanceKm: 0 }] });
    expect(near.confidence).toBe("medium");
    expect(own.peak_date < near.peak_date).toBe(true);
  });

  it("negeert oude, verre en onbekende meldingen", () => {
    const reports = [
      { phase: "peak",    created_at: "2027-03-20T10:00:00Z", distanceKm: 0 },
      { phase: "peak",    created_at: "2027-04-10T10:00:00Z", distanceKm: 5 },
      { phase: "unknown", created_at: "2027-04-10T10:00:00Z", distanceKm: 0 },
    ];
    const f = forecastForLocation({ ...base, reports });
    expect(f.peak_date).toBe("2027-04-17");
    expect(f.confidence).toBe("low");
  });

  it("narcis heeft een breder venster", () => {
    const f = forecastForLocation({ ...base, flowerType: "narcissus", reports: [] });
    expect(daysBetween(f.window_start, f.window_end)).toBe(8);
  });
});

describe("weergave", () => {
  it("toont dagen tot de piek, nu op z'n mooist of voorbij", () => {
    expect(forecastLabel(forecast(), null, "2027-04-13")).toEqual({ key: "forecast.peak_in", days: 5 });
    expect(forecastLabel(forecast(), null, "2027-04-16")).toEqual({ key: "forecast.now_best" });
    expect(forecastLabel(forecast(), null, "2027-04-25")).toEqual({ key: "forecast.past_peak" });
  });

  it("een gemelde piek gaat voor", () => {
    expect(forecastLabel(forecast(), "peak", "2027-04-01")).toEqual({ key: "forecast.now_best" });
  });

  it("deze week: venster overlapt de komende 7 dagen", () => {
    expect(isBestThisWeek(forecast(), "2027-04-09")).toBe(true);
    expect(isBestThisWeek(forecast(), "2027-04-08")).toBe(false);
    expect(isBestThisWeek(forecast(), "2027-04-22")).toBe(false);
  });

  it("planner: alleen vandaag/morgen en niet bij lage betrouwbaarheid", () => {
    expect(isPeakSoon(forecast(), "2027-04-14")).toBe(true);
    expect(isPeakSoon(forecast(), "2027-04-12")).toBe(false);
    expect(isPeakSoon(forecast({ confidence: "low" }), "2027-04-16")).toBe(false);
    expect(isPeakSoon(null, "2027-04-16")).toBe(false);
  });
});
