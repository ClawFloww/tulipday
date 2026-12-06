"use server";

import { createAdminClient } from "@/lib/supabase-admin";
import {
  endAdminSession, hasAdminSession, isAdminToken, requireAdmin, startAdminSession,
} from "@/lib/adminAuth";

type Res = { error?: string };

// ─── Auth ─────────────────────────────────────────────────────────────────────
// Elke andere action hieronder begint met requireAdmin(): server actions zijn
// los aan te roepen, de inlogpagina alleen is geen beveiliging.

/** Na de e-maillink: zet de admin-sessie als het token bij een admin hoort. */
export async function adminLoginWithToken(accessToken: string): Promise<boolean> {
  if (!(await isAdminToken(accessToken))) return false;
  startAdminSession();
  return true;
}

export async function adminCheckSession(): Promise<boolean> {
  return hasAdminSession();
}

export async function adminLogout(): Promise<void> {
  endAdminSession();
}

// ─── Locations ────────────────────────────────────────────────────────────────

export async function adminGetLocations() {
  requireAdmin();
  const sb = createAdminClient();
  const { data, error } = await sb.from("locations").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// Bloeistatus: zelfde vier waarden als de app (lib/bloomStatus.ts). Elke
// wijziging komt, net als bij report_bloom, in bloom_updates (source 'admin').
// Leegmaken (null) wordt niet gelogd: bloom_updates.phase mag niet leeg zijn.
const BLOOM_TO_PHASE: Record<string, string> = {
  early: "first_buds", blooming: "starting", peak: "peak", ending: "fading",
};

async function setBloomStatus(ids: string[], status: string | null): Promise<void> {
  if (status !== null && !BLOOM_TO_PHASE[status]) throw new Error(`Ongeldige bloeistatus: ${status}`);
  if (ids.length === 0) return;
  const sb = createAdminClient();
  const { error } = await sb.from("locations").update({ bloom_status: status }).in("id", ids);
  if (error) throw error;
  if (status) {
    const { error: logError } = await sb.from("bloom_updates").insert(
      ids.map((location_id) => ({ location_id, phase: BLOOM_TO_PHASE[status], source: "admin" })),
    );
    if (logError) throw logError;
  }
}

export async function adminUpdateBloomStatus(id: string, status: string | null): Promise<void> {
  requireAdmin();
  await setBloomStatus([id], status || null);
}

export async function adminBulkUpdateBloomStatus(ids: string[], status: string | null): Promise<void> {
  requireAdmin();
  await setBloomStatus(ids, status || null);
}

export async function adminCreateLocation(fields: Record<string, unknown>): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("locations").insert(fields);
  return { error: error?.message };
}

export async function adminUpdateLocation(id: string, fields: Record<string, unknown>): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("locations").update(fields).eq("id", id);
  return { error: error?.message };
}

export async function adminDeleteLocation(id: string): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("locations").delete().eq("id", id);
  return { error: error?.message };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

export async function adminGetRoutes() {
  requireAdmin();
  const sb = createAdminClient();
  const { data, error } = await sb.from("routes").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function adminCreateRoute(fields: Record<string, unknown>): Promise<{ id?: string; error?: string }> {
  requireAdmin();
  const { data, error } = await createAdminClient().from("routes").insert(fields).select("id").single();
  return { id: data?.id, error: error?.message };
}

export async function adminUpdateRoute(id: string, fields: Record<string, unknown>): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("routes").update(fields).eq("id", id);
  return { error: error?.message };
}

export async function adminDeleteRoute(id: string): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("routes").delete().eq("id", id);
  return { error: error?.message };
}

// ─── Route stops ──────────────────────────────────────────────────────────────

export async function adminGetRouteStops(routeId: string) {
  requireAdmin();
  const { data, error } = await createAdminClient()
    .from("route_stops")
    .select("id, sort_order, location_id, locations(id, title, image_url, category)")
    .eq("route_id", routeId)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as unknown as Array<{
    id: string;
    sort_order: number;
    location_id: string;
    locations: { id: string; title: string; image_url: string | null; category: string };
  }>;
}

export async function adminAddRouteStop(routeId: string, locationId: string, sortOrder: number): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("route_stops").insert({ route_id: routeId, location_id: locationId, sort_order: sortOrder });
  return { error: error?.message };
}

export async function adminRemoveRouteStop(stopId: string): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from("route_stops").delete().eq("id", stopId);
  return { error: error?.message };
}

export async function adminReorderStops(stops: { id: string; sort_order: number }[]): Promise<Res> {
  requireAdmin();
  const sb = createAdminClient();
  const results = await Promise.all(
    stops.map((s) => sb.from("route_stops").update({ sort_order: s.sort_order }).eq("id", s.id))
  );
  const err = results.find((r) => r.error);
  return { error: err?.error?.message };
}

// ─── Featured ─────────────────────────────────────────────────────────────────

export async function adminSetFeatured(
  table: "locations" | "routes",
  id: string,
  featured: boolean
): Promise<Res> {
  requireAdmin();
  const { error } = await createAdminClient().from(table).update({ is_featured: featured }).eq("id", id);
  return { error: error?.message };
}

// ─── Homepage picks ───────────────────────────────────────────────────────────

export async function adminGetAllHomepagePicks(): Promise<Record<string, string[]>> {
  requireAdmin();
  const { data, error } = await createAdminClient()
    .from("homepage_picks")
    .select("section_key, location_id")
    .order("sort_order");
  if (error) throw error;
  const result: Record<string, string[]> = {};
  for (const row of data ?? []) {
    if (!result[row.section_key]) result[row.section_key] = [];
    result[row.section_key].push(row.location_id);
  }
  return result;
}

export async function adminSetHomepagePicks(section: string, orderedLocationIds: string[]): Promise<Res> {
  requireAdmin();
  const sb = createAdminClient();
  const { error: delError } = await sb.from("homepage_picks").delete().eq("section_key", section);
  if (delError) return { error: delError.message };
  if (orderedLocationIds.length === 0) return {};
  const rows = orderedLocationIds.map((location_id, i) => ({ section_key: section, location_id, sort_order: i }));
  const { error } = await sb.from("homepage_picks").insert(rows);
  return { error: error?.message };
}

// ─── Statistieken ─────────────────────────────────────────────────────────────
// page_events is alleen leesbaar voor de service role, dus dit moet op de server.

const STAT_EVENTS = [
  "location_detail", "swipe_right", "save", "share", "photo_upload",
  "nav_start", "nav_finish", "website_click", "bike_rental_click",
] as const;

export type AdminStats = {
  total: number;
  counts: Record<(typeof STAT_EVENTS)[number], number>;
  topLocations: { id: string; title: string; count: number }[];
};

export async function adminGetStats(): Promise<AdminStats> {
  requireAdmin();
  const sb = createAdminClient();
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const countOf = async (event?: string) => {
    let q = sb.from("page_events").select("*", { count: "exact", head: true }).gte("created_at", cutoff);
    if (event) q = q.eq("event_name", event);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };

  const [total, eventCounts, details] = await Promise.all([
    countOf(),
    Promise.all(STAT_EVENTS.map(countOf)),
    sb.from("page_events").select("properties").eq("event_name", "location_detail")
      .gte("created_at", cutoff).limit(5000),
  ]);
  if (details.error) throw details.error;

  const perLocation = new Map<string, number>();
  for (const row of details.data ?? []) {
    const id = (row.properties as Record<string, unknown> | null)?.location_id;
    if (typeof id === "string") perLocation.set(id, (perLocation.get(id) ?? 0) + 1);
  }
  const top = Array.from(perLocation.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const titles = new Map<string, string>();
  if (top.length) {
    const { data } = await sb.from("locations").select("id, title").in("id", top.map(([id]) => id));
    for (const l of data ?? []) titles.set(l.id, l.title);
  }

  return {
    total,
    counts: Object.fromEntries(STAT_EVENTS.map((e, i) => [e, eventCounts[i]])) as AdminStats["counts"],
    topLocations: top.map(([id, count]) => ({ id, title: titles.get(id) ?? "Onbekende locatie", count })),
  };
}
