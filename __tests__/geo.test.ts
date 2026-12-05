/**
 * Tests voor lib/geo.ts
 *
 * Kritiekheid: HOOG
 * - distanceM/distanceKm worden gebruikt voor alle afstandsberekeningen in de
 *   app (dichtstbijzijnde velden, Bij mij, planner, discover-volgorde).
 * - Een fout geeft verkeerde volgorde in Discover, Home, Kaart en planner.
 */

import { describe, it, expect } from "vitest";
import { distanceKm, distanceM } from "@/lib/geo";

describe("distanceM", () => {
  it("geeft 0 meter terug voor hetzelfde punt", () => {
    expect(distanceM(52.2553, 4.5573, 52.2553, 4.5573)).toBe(0);
  });

  it("berekent de afstand Lisse → Keukenhof correct (~1.7 km)", () => {
    // Lisse: 52.2553, 4.5573 / Keukenhof: 52.2697, 4.5461
    const dist = distanceM(52.2553, 4.5573, 52.2697, 4.5461);
    // Tolerantie: ±200 meter (GPS-nauwkeurigheid)
    expect(dist).toBeGreaterThan(1_400);
    expect(dist).toBeLessThan(2_000);
  });

  it("berekent de afstand Amsterdam → Rotterdam correct (~57 km)", () => {
    const dist = distanceM(52.3676, 4.9041, 51.9244, 4.4777);
    expect(dist).toBeGreaterThan(55_000);
    expect(dist).toBeLessThan(60_000);
  });

  it("geeft meters terug (niet kilometers)", () => {
    // Amsterdam → Rotterdam ≈ 57.000 meter, niet 57
    const dist = distanceM(52.3676, 4.9041, 51.9244, 4.4777);
    expect(dist).toBeGreaterThan(1_000);
  });

  it("is symmetrisch: A→B = B→A", () => {
    const ab = distanceM(52.2553, 4.5573, 52.2697, 4.5461);
    const ba = distanceM(52.2697, 4.5461, 52.2553, 4.5573);
    expect(ab).toBeCloseTo(ba, 0); // binnen 1 meter
  });

  it("werkt correct bij grote afstanden (NL → Australië)", () => {
    // Amsterdam → Sydney ≈ 16.800 km
    const dist = distanceM(52.37, 4.90, -33.87, 151.21);
    expect(dist).toBeGreaterThan(16_000_000);
    expect(dist).toBeLessThan(17_500_000);
  });
});

describe("distanceKm", () => {
  it("is distanceM gedeeld door 1000", () => {
    const m  = distanceM(52.3676, 4.9041, 51.9244, 4.4777);
    const km = distanceKm(52.3676, 4.9041, 51.9244, 4.4777);
    expect(km).toBeCloseTo(m / 1000, 6);
  });

  it("berekent Lisse → Keukenhof in km (~1.7)", () => {
    const km = distanceKm(52.2553, 4.5573, 52.2697, 4.5461);
    expect(km).toBeGreaterThan(1.4);
    expect(km).toBeLessThan(2.0);
  });
});
