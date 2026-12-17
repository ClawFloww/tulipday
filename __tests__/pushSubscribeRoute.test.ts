import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const upsert = vi.fn();
const eq = vi.fn();
let recentCount = 0;
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      upsert,
      delete: () => ({ eq }),
      select: () => ({ gte: async () => ({ count: recentCount, error: null }) }),
    }),
  }),
}));

import * as route from "@/app/api/push/subscribe/route";

const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

function send(method: "POST" | "DELETE", body: string) {
  return route[method](new NextRequest("https://tulipday.online/api/push/subscribe", { method, body }));
}
const post = (endpoint: unknown, keys: unknown = KEYS, locale: unknown = "nl") =>
  send("POST", JSON.stringify({ subscription: { endpoint, keys, extra: "x" }, locale }));

describe("/api/push/subscribe", () => {
  beforeEach(() => {
    recentCount = 0;
    upsert.mockReset().mockResolvedValue({ error: null });
    eq.mockReset().mockResolvedValue({ error: null });
  });

  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://db5p.notify.windows.com/w/?token=abc",
  ])("accepteert %s", async (endpoint) => {
    expect((await post(endpoint)).status).toBe(200);
    expect(upsert.mock.calls[0][0]).toEqual({ endpoint, subscription: { endpoint, keys: KEYS }, locale: "nl" });
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://example.com/abc",
    "https://169.254.169.254/latest",
    "https://fcm.googleapis.com.example.com/abc",
    "https://evilpush.apple.com/abc",
    "https://fcm.googleapis.com@example.com/abc",
    "https://fcm.googleapis.com:8443/abc",
    "https://user:pw@fcm.googleapis.com/abc",
    `https://fcm.googleapis.com/${"a".repeat(3000)}`,
    "geen url",
    42,
  ])("weigert %s", async (endpoint) => {
    expect((await post(endpoint)).status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("weigert ontbrekende of ongeldige sleutels en kapotte JSON", async () => {
    const ok = "https://web.push.apple.com/abc";
    expect((await post(ok, null)).status).toBe(400);
    expect((await post(ok, { p256dh: "<script>", auth: KEYS.auth })).status).toBe(400);
    expect((await send("POST", "{")).status).toBe(400);
    expect((await send("POST", "null")).status).toBe(400);
    expect((await send("DELETE", "{")).status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("gebruikt Nederlands bij een onbekende taal", async () => {
    await post("https://web.push.apple.com/abc", KEYS, "xx");
    expect(upsert.mock.calls[0][0].locale).toBe("nl");
  });

  it("stopt bij te veel nieuwe aanmeldingen in een uur", async () => {
    recentCount = 500;
    expect((await post("https://web.push.apple.com/abc")).status).toBe(429);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("stuurt geen databasefout naar buiten", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    upsert.mockResolvedValue({ error: { message: "geheime tabelnaam" } });
    const res = await post("https://web.push.apple.com/abc");
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("geheime tabelnaam");
  });

  it("verwijdert een abonnement", async () => {
    const endpoint = "https://web.push.apple.com/abc";
    expect((await send("DELETE", JSON.stringify({ endpoint }))).status).toBe(200);
    expect(eq).toHaveBeenCalledWith("endpoint", endpoint);
  });
});
