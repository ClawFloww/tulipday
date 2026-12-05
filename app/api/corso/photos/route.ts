import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { corsPreflight, withCors } from "@/lib/cors";

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const stopId = searchParams.get("stop_id");

  const sb = getServiceClient();
  let query = sb
    .from("corso_photos")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(50);

  if (stopId) query = query.eq("stop_id", stopId);

  const { data, error } = await query;
  if (error) return withCors(req, NextResponse.json({ error: error.message }, { status: 500 }));
  return withCors(req, NextResponse.json(data ?? []));
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return withCors(req, NextResponse.json({ error: "Invalid JSON" }, { status: 400 })); }

  const { image_url, caption, stop_id, stop_naam, lat, lng } = body as {
    image_url?: unknown; caption?: unknown;
    stop_id?: unknown; stop_naam?: unknown;
    lat?: unknown; lng?: unknown;
  };

  // Alleen foto's die de app zelf in Storage heeft gezet (corso/-map)
  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/location-images/corso/`;
  if (typeof image_url !== "string" || !image_url.startsWith(storagePrefix)) {
    return withCors(req, NextResponse.json({ error: "Invalid image_url" }, { status: 400 }));
  }

  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const num  = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

  const sb = getServiceClient();
  const { data, error } = await sb
    .from("corso_photos")
    .insert({
      image_url,
      caption:     text(caption, 200),
      stop_id:     text(stop_id, 60) ?? "onbekend",
      stop_naam:   text(stop_naam, 60),
      lat:         num(lat),
      lng:         num(lng),
      uploader_ip: ip,
      status:      "pending",
    })
    .select()
    .single();

  if (error) return withCors(req, NextResponse.json({ error: error.message }, { status: 500 }));
  return withCors(req, NextResponse.json(data, { status: 201 }));
}

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req);
}
