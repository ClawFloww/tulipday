import { describe, expect, it } from "vitest";
import { buildHomeFeed, isNewLocation } from "@/lib/homeFeed";
import { nearestVillage, villageInText } from "@/lib/villages";
import { villageOf } from "@/lib/homeFeed";
import type { Location } from "@/lib/types";

function loc(over: Partial<Location>): Location {
  return {
    id: over.id ?? Math.random().toString(36), title: "x", slug: "x", category: "flower_field",
    latitude: 52.2553, longitude: 4.5573, address: null, short_description: null, full_description: null,
    flower_type: null, bloom_status: null, photo_score: null, crowd_score: null, access_type: null,
    parking_info: null, best_visit_time: null, image_url: null, opening_hours: null, website_url: null,
    is_featured: false, is_active: true, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

describe("nearestVillage", () => {
  it("koppelt een punt aan het dichtstbijzijnde kerndorp", () => {
    expect(nearestVillage(52.2553, 4.5573)).toBe("lisse");
    expect(nearestVillage(52.2990, 4.5360)).toBe("de_zilk");
    expect(nearestVillage(52.2620, 4.4930)).toBe("noordwijkerhout");
  });
});

describe("villageOf", () => {
  it("haalt het dorp uit adres of titel, ook als een ander dorp dichterbij ligt", () => {
    // Bij Noordwijkerhout, maar volgens de titel in Noordwijk
    const field = loc({ title: "Kraaierslaan, Noordwijk · veld 2", latitude: 52.2617, longitude: 4.4931 });
    expect(villageOf(field)).toBe("noordwijk");
    expect(villageOf(loc({ address: "Zilkerduinweg 3, De Zilk" }))).toBe("de_zilk");
  });

  it("verwart Noordwijk niet met Noordwijkerhout", () => {
    expect(villageInText("Leeweg, Noordwijkerhout")).toBe("noordwijkerhout");
    expect(villageInText("Hoofdstraat 1, Noordwijk")).toBe("noordwijk");
    expect(villageInText("Heereweg 9")).toBeNull();
  });

  it("valt terug op het dichtstbijzijnde dorp", () => {
    expect(villageOf(loc({ title: "Veld", latitude: 52.2917, longitude: 4.5783 }))).toBe("hillegom");
  });
});

describe("buildHomeFeed", () => {
  const lisseField   = loc({ id: "a", bloom_status: "blooming" });
  const lissePeak    = loc({ id: "b", bloom_status: "peak" });
  const hillegomFood = loc({ id: "c", category: "food", latitude: 52.2917, longitude: 4.5783 });
  const parking      = loc({ id: "d", category: "parking" });
  const freeKids     = loc({ id: "e", category: "attraction", tags: ["free", "kids"] });

  const all = [lisseField, lissePeak, hillegomFood, parking, freeKids];

  it("filtert op dorp en laat parkeren weg", () => {
    const ids = buildHomeFeed(all, { category: "popular", village: "lisse", filters: [] }).map((l) => l.id);
    expect(ids).not.toContain("c");
    expect(ids).not.toContain("d");
  });

  it("zet volle bloei bovenaan bij Populair", () => {
    const ids = buildHomeFeed(all, { category: "popular", village: null, filters: [] }).map((l) => l.id);
    expect(ids.slice(0, 2)).toEqual(["b", "a"]);
  });

  it("filtert op categorie en filters", () => {
    expect(buildHomeFeed(all, { category: "food", village: null, filters: [] }).map((l) => l.id)).toEqual(["c"]);
    expect(buildHomeFeed(all, { category: "popular", village: null, filters: ["free", "kids"] }).map((l) => l.id)).toEqual(["e"]);
    expect(buildHomeFeed(all, { category: "popular", village: null, filters: ["in_bloom"] }).map((l) => l.id)).toEqual(["b", "a"]);
    const parked = loc({ id: "p", parking_info: "Parkeerplaats aan de Heereweg" });
    expect(buildHomeFeed([...all, parked], { category: "popular", village: null, filters: ["parking"] }).map((l) => l.id)).toEqual(["p"]);
  });

  it("zet Premium-partners bovenaan bij horeca", () => {
    const f1 = loc({ id: "f1", category: "food", is_featured: true });
    const f2 = loc({ id: "f2", category: "food" });
    const ids = buildHomeFeed([f1, f2], {
      category: "food", village: null, filters: [], tierOf: (id) => (id === "f2" ? "premium" : undefined),
    }).map((l) => l.id);
    expect(ids).toEqual(["f2", "f1"]);
  });
});

describe("isNewLocation", () => {
  it("is nieuw binnen 14 dagen", () => {
    const now = new Date("2026-03-15T00:00:00Z");
    expect(isNewLocation(loc({ created_at: "2026-03-10T00:00:00Z" }), now)).toBe(true);
    expect(isNewLocation(loc({ created_at: "2026-02-01T00:00:00Z" }), now)).toBe(false);
  });
});
