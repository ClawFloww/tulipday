// Sessie voor het admin-paneel: een gesigneerde, httpOnly cookie.
// Alleen importeren vanuit server actions (gebruikt next/headers en node:crypto).
//
// Token = "<verloopt-ms>.<hmac>". De sleutel is afgeleid van ADMIN_PASSWORD,
// dus een nieuw wachtwoord maakt alle bestaande sessies ongeldig.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "tulipday_admin";
const MAX_AGE_S = 60 * 60 * 12; // 12 uur

function secret(): Buffer | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHash("sha256").update(`tulipday-admin-session:${pw}`).digest();
}

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function checkAdminPassword(password: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  // Hash eerst, zodat de vergelijking niet afhangt van de lengte.
  const a = createHash("sha256").update(password).digest();
  const b = createHash("sha256").update(pw).digest();
  return timingSafeEqual(a, b);
}

export function startAdminSession(): void {
  const key = secret();
  if (!key) throw new Error("ADMIN_PASSWORD is niet ingesteld");
  const exp = String(Date.now() + MAX_AGE_S * 1000);
  cookies().set(COOKIE, `${exp}.${sign(exp, key)}`, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "strict",
    path:     "/",
    maxAge:   MAX_AGE_S,
  });
}

export function endAdminSession(): void {
  cookies().delete(COOKIE);
}

export function hasAdminSession(): boolean {
  const key = secret();
  const token = cookies().get(COOKIE)?.value;
  if (!key || !token) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !safeEqual(mac, sign(exp, key))) return false;
  return Number(exp) > Date.now();
}

/** Bovenaan elke admin server action: gooit een fout zonder geldige sessie. */
export function requireAdmin(): void {
  if (!hasAdminSession()) throw new Error("Niet ingelogd als admin");
}
