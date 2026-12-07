/**
 * Tests voor Mijn bloemen (lib/flowerFinds.ts).
 *
 * Kritiekheid: MIDDEL
 * - Elke soort telt één keer; herhaalde scans geven geen nieuwe mijlpaal.
 * - Opslaan mag nooit gooien: de scan zelf moet altijd blijven werken.
 */

import { beforeEach, describe, it, expect, vi } from "vitest";

const insert = vi.hoisted(() => vi.fn());
const select = vi.hoisted(() => vi.fn());
const ensureUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      insert,
      select: () => ({ eq: () => ({ order: select }) }),
    }),
  },
}));
vi.mock("@/lib/auth", () => ({ ensureUser }));

import { clearFindPhotos, fetchFinds, findPhotos, milestoneReached, recordFind, summarize } from "@/lib/flowerFinds";
import type { FlowerFind } from "@/lib/flowerFinds";
import type { ScanResult } from "@/lib/flowerScan";

const find = (over: Partial<FlowerFind>): FlowerFind => ({
  bulbKey: null, commonName: "Bloem", locationId: null, foundAt: "2027-04-01T10:00:00Z", ...over,
});

const scan: ScanResult = {
  isFlower: true, bulbKey: "tulip", commonName: "Tulp",
  scientificName: "Tulipa", confidence: "high", facts: [],
};

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  ensureUser.mockReset().mockResolvedValue("u1");
  localStorage.clear();
});

describe("summarize", () => {
  it("bewaart per soort de eerste vondst en telt elke soort één keer", () => {
    const c = summarize([
      find({ bulbKey: "tulip", foundAt: "2027-04-01T10:00:00Z" }),
      find({ bulbKey: "tulip", foundAt: "2027-04-02T10:00:00Z" }),
      find({ bulbKey: "crocus", foundAt: "2027-03-01T10:00:00Z" }),
    ]);
    expect(c.count).toBe(2);
    expect(c.bulbs.tulip?.foundAt).toBe("2027-04-01T10:00:00Z");
    expect(c.bulbs.crocus).toBeDefined();
  });

  it("geeft andere vondsten uniek (hoofdletterongevoelig), nieuwste eerst", () => {
    const c = summarize([
      find({ commonName: "Paardenbloem", foundAt: "2027-04-01T10:00:00Z" }),
      find({ commonName: "Madeliefje", foundAt: "2027-04-02T10:00:00Z" }),
      find({ commonName: "paardenbloem", foundAt: "2027-04-03T10:00:00Z" }),
    ]);
    expect(c.others.map((f) => f.commonName.toLowerCase())).toEqual(["paardenbloem", "madeliefje"]);
    expect(c.count).toBe(0);
  });
});

describe("milestoneReached", () => {
  it("meldt 1, 5 en 11 alleen bij het bereiken ervan", () => {
    expect(milestoneReached(0, 1)).toBe(1);
    expect(milestoneReached(4, 5)).toBe(5);
    expect(milestoneReached(10, 11)).toBe(11);
    expect(milestoneReached(5, 5)).toBeNull();
    expect(milestoneReached(2, 3)).toBeNull();
  });
});

describe("recordFind", () => {
  it("slaat soort, ingekorte naam en veld op", async () => {
    const long = { ...scan, commonName: "x".repeat(120) };
    expect(await recordFind(long, "loc1")).toBe(true);
    expect(insert).toHaveBeenCalledWith({
      user_id: "u1", bulb_key: "tulip", common_name: "x".repeat(80), location_id: "loc1",
    });
  });

  it("geeft false bij een databasefout of zonder gebruiker, zonder te gooien", async () => {
    insert.mockResolvedValueOnce({ error: { message: "kapot" } });
    expect(await recordFind(scan, null)).toBe(false);
    ensureUser.mockResolvedValueOnce(null);
    expect(await recordFind(scan, null)).toBe(false);
    insert.mockRejectedValueOnce(new Error("offline"));
    expect(await recordFind(scan, null)).toBe(false);
  });
});

describe("fetchFinds", () => {
  it("geeft null (niet: lege verzameling) als laden mislukt", async () => {
    select.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    expect(await fetchFinds()).toBeNull();
    select.mockRejectedValueOnce(new Error("offline"));
    expect(await fetchFinds()).toBeNull();
    ensureUser.mockResolvedValueOnce(null);
    expect(await fetchFinds()).toBeNull();
  });

  it("zet rijen om naar vondsten", async () => {
    select.mockResolvedValueOnce({
      data: [{ bulb_key: "tulip", common_name: "Tulp", location_id: null, found_at: "2027-04-01" }], error: null,
    });
    expect(await fetchFinds()).toEqual([{ bulbKey: "tulip", commonName: "Tulp", locationId: null, foundAt: "2027-04-01" }]);
  });
});

describe("findPhotos", () => {
  it("wist de miniaturen (bij uitloggen of account verwijderen)", () => {
    localStorage.setItem("tulipday_find_photos", JSON.stringify({ tulip: "data:x" }));
    clearFindPhotos();
    expect(findPhotos()).toEqual({});
  });

  it("geeft een leeg object bij kapotte opslag", () => {
    localStorage.setItem("tulipday_find_photos", "{kapot");
    expect(findPhotos()).toEqual({});
  });
});
