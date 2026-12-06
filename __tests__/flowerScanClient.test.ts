/**
 * Tests voor de client-kant van de bloemenscanner (scanFlower, fetchBloomingFields).
 *
 * Kritiekheid: MIDDEL
 * - Elke foutcode van de route moet tot een begrijpelijke melding leiden.
 * - "Nu in bloei" mag alleen velden van de gescande soort met een bloeistatus tonen.
 */

import { beforeEach, describe, it, expect, vi } from "vitest";

const rows: unknown[] = [];

vi.mock("@/lib/supabase", () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    not: () => Promise.resolve({ data: rows, error: null }),
  };
  return {
    supabase: {
      from: () => chain,
      auth: { getSession: () => Promise.resolve({ data: { session: { access_token: "tok" } } }) },
    },
  };
});
vi.mock("@/lib/auth", () => ({ ensureUser: () => Promise.resolve("u1") }));
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));

import { fetchBloomingFields, scanFlower } from "@/lib/flowerScan";

const photo = new File(["img"], "bloem.heic", { type: "image/heic" });
const result = {
  isFlower: true, bulbKey: "tulip", commonName: "Tulp",
  scientificName: "Tulipa", confidence: "high", facts: [],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  rows.length = 0;
  compress.mockReset().mockResolvedValue(new File(["jpeg"], "x.jpg", { type: "image/jpeg" }));
  fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(result), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

describe("scanFlower", () => {
  it("weigert een bestand dat geen afbeelding is zonder aanroep", async () => {
    const pdf = new File(["%PDF"], "menu.pdf", { type: "application/pdf" });
    expect(await scanFlower(pdf, "nl")).toEqual({ ok: false, reason: "invalid_image" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stuurt een base64-JPEG met token en taal", async () => {
    await scanFlower(photo, "fr");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(init.body))).toEqual({ image: btoa("jpeg"), locale: "fr" });
  });

  it("comprimeert tot ±400 kB zonder web worker van een CDN", async () => {
    await scanFlower(photo, "nl");
    expect(compress).toHaveBeenCalledWith(photo, expect.objectContaining({
      maxWidthOrHeight: 1024, maxSizeMB: 0.4, initialQuality: 0.85, fileType: "image/jpeg", useWebWorker: false,
    }));
  });

  it("geeft het resultaat terug bij 200", async () => {
    expect(await scanFlower(photo, "nl")).toEqual({ ok: true, result });
  });

  it.each([
    [429, "too_many_scans"],
    [400, "invalid_image"],
    [502, "error"],
    [504, "error"],
  ])("vertaalt status %i naar %s", async (status, reason) => {
    fetchMock.mockResolvedValue(new Response("{}", { status }));
    expect(await scanFlower(photo, "nl")).toEqual({ ok: false, reason });
  });

  it("meldt offline als fetch zelf faalt", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await scanFlower(photo, "nl")).toEqual({ ok: false, reason: "offline" });
  });
});

describe("fetchBloomingFields", () => {
  const field = (id: string, flower_type: string | null, bloom_status: string | null, latitude = 52.27, longitude = 4.55) =>
    ({ id, slug: id, title: id, flower_type, bloom_status, latitude, longitude });

  it("houdt alleen velden van de soort met een bloeistatus", async () => {
    rows.push(field("a", "Tulpen, hyacint", "blooming"), field("b", "Narcis", "peak"), field("c", "tulp", null));
    const fields = await fetchBloomingFields("tulip");
    expect(fields.map((f) => f.id)).toEqual(["a"]);
  });

  it("sorteert zonder locatie op bloeistatus (piek eerst)", async () => {
    rows.push(field("a", "tulp", "ending"), field("b", "tulp", "peak"), field("c", "tulp", "blooming"));
    expect((await fetchBloomingFields("tulip")).map((f) => f.id)).toEqual(["b", "c", "a"]);
  });

  it("sorteert met locatie op afstand en geeft er max. 3", async () => {
    rows.push(
      field("ver", "tulp", "peak", 52.40, 4.60),
      field("dichtbij", "tulp", "ending", 52.271, 4.551),
      field("midden", "tulp", "peak", 52.30, 4.56),
      field("verst", "tulp", "peak", 52.60, 4.70),
    );
    const fields = await fetchBloomingFields("tulip", { lat: 52.27, lng: 4.55 });
    expect(fields.map((f) => f.id)).toEqual(["dichtbij", "midden", "ver"]);
  });
});
