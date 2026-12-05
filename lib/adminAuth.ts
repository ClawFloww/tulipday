// Sessie voor het admin-paneel: een gesigneerde, httpOnly cookie.
// Alleen importeren vanuit server actions (gebruikt next/headers en node:crypto).
//
// Inloggen gaat met een e-maillink (Supabase Auth). De callback stuurt het
// access token naar de server; die checkt het bij Supabase en kijkt of het
// adres in de tabel `admins` staat. Pas dan zetten we de cookie.
//
// Token = "<verloopt-ms>.<hmac>". De sleutel is afgeleid van de service role
// key, dus die roteren maakt alle bestaande sessies ongeldig.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase-admin";

const COOKIE = "tulipday_admin";
const MAX_AGE_S = 60 * 60 * 12; // 12 uur

function secret(): Buffer | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createHash("sha256").update(`tulipday-admin-session:${key}`).digest();
}

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** True als het Supabase access token geldig is én het adres in `admins` staat. */
export async function isAdminToken(accessToken: string): Promise<boolean> {
  if (!accessToken) return false;
  const sb = createAdminClient();
  const { data, error } = await sb.auth.getUser(accessToken);
  const email = data.user?.email?.toLowerCase();
  if (error || !email || !data.user?.email_confirmed_at) return false;

  const { data: row } = await sb.from("admins").select("email").eq("email", email).maybeSingle();
  return !!row;
}

export function startAdminSession(): void {
  const key = secret();
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is niet ingesteld");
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
