import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { corsPreflight, withCors } from "@/lib/cors";

function getSb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

// Alleen adressen van echte pushdiensten: bij het versturen doet onze server een
// verzoek naar elk opgeslagen adres (Chrome/Edge/Samsung, Firefox, Safari, Windows).
const PUSH_HOSTS = ["fcm.googleapis.com"];
const PUSH_HOST_SUFFIXES = [".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"];
const LOCALES = ["nl", "en", "de", "fr", "es", "zh"];
const BASE64URL = /^[A-Za-z0-9_-]{16,200}={0,2}$/;
const MAX_NEW_PER_HOUR = 500; // van iedereen samen; zo hoeven we geen IP-adres te bewaren

function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const { protocol, hostname, port, username, password } = new URL(value);
    return protocol === "https:" && !port && !username && !password
      && (PUSH_HOSTS.includes(hostname) || PUSH_HOST_SUFFIXES.some((s) => hostname.endsWith(s)));
  } catch {
    return false;
  }
}

const isKey = (value: unknown): value is string => typeof value === "string" && BASE64URL.test(value);

function fail(req: NextRequest, error: string, status: number) {
  return withCors(req, NextResponse.json({ error }, { status }));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const endpoint = body?.subscription?.endpoint;
  const p256dh = body?.subscription?.keys?.p256dh;
  const auth = body?.subscription?.keys?.auth;
  if (!isPushEndpoint(endpoint) || !isKey(p256dh) || !isKey(auth)) {
    return fail(req, "Invalid subscription", 400);
  }
  const locale = LOCALES.includes(body.locale) ? body.locale : "nl";

  const sb = getSb();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await sb
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true })
    .gte("created_at", hourAgo);
  if (countError) {
    console.error("push subscribe: tellen mislukt", countError);
    return fail(req, "Could not save subscription", 500);
  }
  if ((count ?? 0) >= MAX_NEW_PER_HOUR) return fail(req, "Too many requests", 429);

  const { error } = await sb.from("push_subscriptions").upsert(
    { endpoint, subscription: { endpoint, keys: { p256dh, auth } }, locale },
    { onConflict: "endpoint" }
  );
  if (error) {
    console.error("push subscribe: opslaan mislukt", error);
    return fail(req, "Could not save subscription", 500);
  }
  return withCors(req, NextResponse.json({ ok: true }));
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const endpoint = body?.endpoint;
  if (typeof endpoint !== "string" || !endpoint) return fail(req, "Missing endpoint", 400);

  const { error } = await getSb().from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) {
    console.error("push unsubscribe: verwijderen mislukt", error);
    return fail(req, "Could not remove subscription", 500);
  }
  return withCors(req, NextResponse.json({ ok: true }));
}

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req);
}
