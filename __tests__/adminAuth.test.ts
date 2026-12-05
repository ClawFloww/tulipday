import { beforeEach, describe, expect, it, vi } from "vitest";

// Minimale cookie-opslag in plaats van next/headers
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: () => ({
    get:    (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set:    (name: string, value: string) => { jar.set(name, value); },
    delete: (name: string) => { jar.delete(name); },
  }),
}));

// Nep-Supabase: één geldig token en één adres in `admins`
type FakeUser = { email: string; email_confirmed_at: string | null };
const users: Record<string, FakeUser> = {};
const admins = new Set<string>();
vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: () => ({
    auth: {
      getUser: async (token: string) =>
        users[token]
          ? { data: { user: users[token] }, error: null }
          : { data: { user: null }, error: { message: "invalid" } },
    },
    from: () => ({
      select: () => ({
        eq: (_col: string, email: string) => ({
          maybeSingle: async () => ({ data: admins.has(email) ? { email } : null, error: null }),
        }),
      }),
    }),
  }),
}));

import {
  endAdminSession, hasAdminSession, isAdminToken, requireAdmin, startAdminSession,
} from "@/lib/adminAuth";

describe("adminAuth", () => {
  beforeEach(() => {
    jar.clear();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
    for (const k of Object.keys(users)) delete users[k];
    admins.clear();
    vi.useRealTimers();
  });

  it("accepteert alleen een geldig token van een bevestigd admin-adres", async () => {
    users["ok"]      = { email: "Admin@Voorbeeld.nl", email_confirmed_at: "2026-01-01" };
    users["geen"]    = { email: "iemand@voorbeeld.nl", email_confirmed_at: "2026-01-01" };
    users["onbev"]   = { email: "admin@voorbeeld.nl", email_confirmed_at: null };
    admins.add("admin@voorbeeld.nl");

    expect(await isAdminToken("ok")).toBe(true);       // hoofdletters maken niet uit
    expect(await isAdminToken("geen")).toBe(false);    // niet in admins
    expect(await isAdminToken("onbev")).toBe(false);   // e-mail niet bevestigd
    expect(await isAdminToken("vals")).toBe(false);    // ongeldig token
    expect(await isAdminToken("")).toBe(false);
  });

  it("weigert alles zonder service role key", () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(hasAdminSession()).toBe(false);
    expect(() => startAdminSession()).toThrow();
  });

  it("requireAdmin gooit zonder sessie en slaagt met sessie", () => {
    expect(() => requireAdmin()).toThrow();
    startAdminSession();
    expect(() => requireAdmin()).not.toThrow();
    endAdminSession();
    expect(() => requireAdmin()).toThrow();
  });

  it("weigert een vervalste of aangepaste cookie", () => {
    jar.set("tulipday_admin", "1");
    expect(hasAdminSession()).toBe(false);
    startAdminSession();
    const [exp, mac] = jar.get("tulipday_admin")!.split(".");
    jar.set("tulipday_admin", `${Number(exp) + 1e9}.${mac}`);
    expect(hasAdminSession()).toBe(false);
  });

  it("maakt sessies ongeldig na een nieuwe service role key", () => {
    startAdminSession();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "nieuw";
    expect(hasAdminSession()).toBe(false);
  });

  it("laat een sessie na 12 uur verlopen", () => {
    vi.useFakeTimers();
    startAdminSession();
    vi.advanceTimersByTime(12 * 60 * 60 * 1000 + 1);
    expect(hasAdminSession()).toBe(false);
  });
});
