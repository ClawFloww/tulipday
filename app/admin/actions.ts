"use server";

import { getAdminClient } from "@/lib/supabase-admin-client";
import {
  checkAdminPassword, endAdminSession, hasAdminSession, requireAdmin, startAdminSession,
} from "@/lib/adminAuth";

type Res = { error?: string };

// ─── Auth ─────────────────────────────────────────────────────────────────────
// Elke andere action hieronder begint met requireAdmin(): server actions zijn
// los aan te roepen, de inlogpagina alleen is geen beveiliging.

export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (!checkAdminPassword(password)) {
    await new Promise((r) => setTimeout(r, 1000)); // remt raden af
    return false;
  }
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
  const sb = getAdminClient();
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
  const sb = getAdminClient();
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
  const { error } = await getAdminClient().from("locations").insert(fields);
  return { error: error?.message };
}

export async function adminUpdateLocation(id: string, fields: Record<string, unknown>): Promise<Res> {
  requireAdmin();
  const { error } = await getAdminClient().from("locations").update(fields).eq("id", id);
  return { error: error?.message };
}

export async function adminDeleteLocation(id: string): Promise<Res> {
  requireAdmin();
  const { error } = await getAdminClient().from("locations").delete().eq("id", id);
  return { error: error?.message };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

export async function adminGetRoutes() {
  requireAdmin();
  const sb = getAdminClient();
  const { data, error } = await sb.from("routes").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function adminCreateRoute(fields: Record<string, unknown>): Promise<{ id?: string; error?: string }> {
  requireAdmin();
  const { data, error } = await getAdminClient().from("routes").insert(fields).select("id").single();
  return { id: data?.id, error: error?.message };
}

export async function adminUpdateRoute(id: string, fields: Record<string, unknown>): Promise<Res> {
  requireAdmin();
  const { error } = await getAdminClient().from("routes").update(fields).eq("id", id);
  return { error: error?.message };
}

export async function adminDeleteRoute(id: string): Promise<Res> {
  requireAdmin();
  const { error } = await getAdminClient().from("routes").delete().eq("id", id);
  return { error: error?.message };
}

// ─── Route stops ──────────────────────────────────────────────────────────────

export async function adminGetRouteStops(routeId: string) {
  requireAdmin();
  const { data, error } = await getAdminClient()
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
  const { error } = await getAdminClient().from("route_stops").insert({ route_id: routeId, location_id: locationId, sort_order: sortOrder });
  return { error: error?.message };
}

export async function adminRemoveRouteStop(stopId: string): Promise<Res> {
  requireAdmin();
  const { error } = await getAdminClient().from("route_stops").delete().eq("id", stopId);
  return { error: error?.message };
}

export async function adminReorderStops(stops: { id: string; sort_order: number }[]): Promise<Res> {
  requireAdmin();
  const sb = getAdminClient();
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
  const { error } = await getAdminClient().from(table).update({ is_featured: featured }).eq("id", id);
  return { error: error?.message };
}

// ─── Homepage picks ───────────────────────────────────────────────────────────

export async function adminGetAllHomepagePicks(): Promise<Record<string, string[]>> {
  requireAdmin();
  const { data, error } = await getAdminClient()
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
  const sb = getAdminClient();
  const { error: delError } = await sb.from("homepage_picks").delete().eq("section_key", section);
  if (delError) return { error: delError.message };
  if (orderedLocationIds.length === 0) return {};
  const rows = orderedLocationIds.map((location_id, i) => ({ section_key: section, location_id, sort_order: i }));
  const { error } = await sb.from("homepage_picks").insert(rows);
  return { error: error?.message };
}
