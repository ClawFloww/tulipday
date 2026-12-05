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

import {
  checkAdminPassword, endAdminSession, hasAdminSession, requireAdmin, startAdminSession,
} from "@/lib/adminAuth";

describe("adminAuth", () => {
  beforeEach(() => {
    jar.clear();
    process.env.ADMIN_PASSWORD = "test-wachtwoord";
    vi.useRealTimers();
  });

  it("controleert het wachtwoord", () => {
    expect(checkAdminPassword("test-wachtwoord")).toBe(true);
    expect(checkAdminPassword("fout")).toBe(false);
    expect(checkAdminPassword("")).toBe(false);
  });

  it("weigert alles zonder ingesteld wachtwoord", () => {
    delete process.env.ADMIN_PASSWORD;
    expect(checkAdminPassword("")).toBe(false);
    expect(hasAdminSession()).toBe(false);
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

  it("maakt sessies ongeldig na een nieuw wachtwoord", () => {
    startAdminSession();
    process.env.ADMIN_PASSWORD = "nieuw";
    expect(hasAdminSession()).toBe(false);
  });

  it("laat een sessie na 12 uur verlopen", () => {
    vi.useFakeTimers();
    startAdminSession();
    vi.advanceTimersByTime(12 * 60 * 60 * 1000 + 1);
    expect(hasAdminSession()).toBe(false);
  });
});
