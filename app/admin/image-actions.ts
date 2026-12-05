"use server";

// Server actions voor de Afbeeldingen-tab in het admin-paneel.
//
// De upload loopt bewust via een server action met de service-role client:
// het admin-paneel draait client-side op de anon key (zie supabase-admin-client),
// en de storage-policies op `location-images` staan geen anonieme insert toe.
// De browser comprimeert de foto eerst, hier gaat alleen de kant-en-klare
// JPEG naar Storage.

import { getAdminClient } from "@/lib/supabase-admin-client";
import { requireAdmin } from "@/lib/adminAuth";

const BUCKET = "location-images";

// Een nieuwe foto heeft een andere maker: oude bronvermelding wissen.
const NO_CREDIT = { image_credit_name: null, image_credit_url: null };

export type ImageAuditKind = "location" | "route";

export interface ImageAuditItem {
  kind:       ImageAuditKind;
  id:         string;
  title:      string;
  slug:       string;
  group:      string;          // category bij locaties, activity bij routes
  imageUrl:   string | null;
  creditName: string | null;   // bronvermelding (image_credit_name)
  creditUrl:  string | null;
  sharedWith: number;          // aantal andere items met dezelfde URL (0 = uniek)
}

// ─── Audit ────────────────────────────────────────────────────────────────────

export async function adminGetImageAudit(): Promise<ImageAuditItem[]> {
  requireAdmin();
  const sb = getAdminClient();

  const [locRes, routeRes] = await Promise.all([
    sb.from("locations").select("id, title, slug, category, image_url, image_credit_name, image_credit_url").eq("is_active", true),
    sb.from("routes").select("id, title, slug, activity, route_type, cover_image_url, image_credit_name, image_credit_url").eq("is_active", true),
  ]);
  if (locRes.error)   throw locRes.error;
  if (routeRes.error) throw routeRes.error;

  const items: ImageAuditItem[] = [
    ...(locRes.data ?? []).map((l) => ({
      kind:       "location" as const,
      id:         l.id,
      title:      l.title,
      slug:       l.slug,
      group:      l.category ?? "—",
      imageUrl:   l.image_url || null,
      creditName: l.image_credit_name || null,
      creditUrl:  l.image_credit_url || null,
      sharedWith: 0,
    })),
    ...(routeRes.data ?? []).map((r) => ({
      kind:       "route" as const,
      id:         r.id,
      title:      r.title,
      slug:       r.slug,
      group:      r.activity ?? r.route_type ?? "—",
      imageUrl:   r.cover_image_url || null,
      creditName: r.image_credit_name || null,
      creditUrl:  r.image_credit_url || null,
      sharedWith: 0,
    })),
  ];

  // Tel per URL hoe vaak hij voorkomt — locaties en routes apart, want een
  // route die toevallig dezelfde foto als een locatie heeft is geen probleem.
  for (const kind of ["location", "route"] as const) {
    const counts = new Map<string, number>();
    for (const it of items) {
      if (it.kind !== kind || !it.imageUrl) continue;
      counts.set(it.imageUrl, (counts.get(it.imageUrl) ?? 0) + 1);
    }
    for (const it of items) {
      if (it.kind !== kind || !it.imageUrl) continue;
      it.sharedWith = (counts.get(it.imageUrl) ?? 1) - 1;
    }
  }

  return items.sort((a, b) => a.title.localeCompare(b.title, "nl"));
}

// ─── Upload ───────────────────────────────────────────────────────────────────

export async function adminUploadImage(
  formData: FormData
): Promise<{ url?: string; error?: string }> {
  requireAdmin();
  const kind = formData.get("kind") as ImageAuditKind | null;
  const id   = formData.get("id")   as string | null;
  const slug = formData.get("slug") as string | null;
  const file = formData.get("file") as File | null;

  if (!kind || !id || !file) return { error: "Ontbrekende velden" };
  if (!file.type.startsWith("image/")) return { error: "Geen afbeelding" };

  const sb = getAdminClient();

  // Timestamp in het pad zodat een vervangen foto niet blijft hangen in caches.
  const safeSlug = (slug || id).replace(/[^a-z0-9-]/gi, "-").toLowerCase();
  const path     = kind === "route"
    ? `routes/${safeSlug}-${Date.now()}.jpg`
    : `admin/${safeSlug}-${Date.now()}.jpg`;

  const { error: upErr } = await sb.storage
    .from(BUCKET)
    .upload(path, file, { contentType: "image/jpeg", upsert: false });
  if (upErr) return { error: upErr.message };

  const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(path);
  const url = urlData.publicUrl;

  const { error: dbErr } = kind === "route"
    ? await sb.from("routes").update({ cover_image_url: url, ...NO_CREDIT }).eq("id", id)
    : await sb.from("locations").update({ image_url: url, ...NO_CREDIT }).eq("id", id);
  if (dbErr) return { error: dbErr.message };

  return { url };
}

// ─── Losse URL koppelen ───────────────────────────────────────────────────────
// Voor stockfoto's die al ergens online staan, of een handmatig geüploade URL.

export async function adminSetImageUrl(
  kind: ImageAuditKind,
  id: string,
  url: string
): Promise<{ error?: string }> {
  requireAdmin();
  const clean = url.trim();
  if (clean && !/^https?:\/\//i.test(clean)) return { error: "URL moet met http(s):// beginnen" };

  const sb = getAdminClient();
  const table  = kind === "route" ? "routes" : "locations";
  const column = kind === "route" ? "cover_image_url" : "image_url";

  // Bronvermelding alleen wissen als de URL echt verandert
  const { data: current } = await sb.from(table).select(column).eq("id", id).single();
  const changed = (current as Record<string, string | null> | null)?.[column] !== (clean || null);

  const { error } = await sb.from(table)
    .update({ [column]: clean || null, ...(changed ? NO_CREDIT : {}) })
    .eq("id", id);

  return { error: error?.message };
}

// ─── Bronvermelding ───────────────────────────────────────────────────────────

export async function adminSetImageCredit(
  kind: ImageAuditKind,
  id: string,
  name: string,
  url: string
): Promise<{ error?: string }> {
  requireAdmin();
  const cleanName = name.trim();
  const cleanUrl  = url.trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) return { error: "Link moet met http(s):// beginnen" };
  if (cleanUrl && !cleanName) return { error: "Vul ook een naam in" };

  const { error } = await getAdminClient()
    .from(kind === "route" ? "routes" : "locations")
    .update({ image_credit_name: cleanName || null, image_credit_url: cleanUrl || null })
    .eq("id", id);
  return { error: error?.message };
}
