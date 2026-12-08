"use client";

// Query-helpers voor de Partner Portal — uitsluitend client-side. RLS-policies
// in de database garanderen dat een ingelogde partner enkel eigen data ziet
// en kan inserten. Bloei melden gaat via de Supabase-functie
// partner_report_bloom, die ook locations.bloom_status bijwerkt.

import { supabase } from "@/lib/supabase";
import { isBloomStatus } from "@/lib/bloomStatus";
import type { BloomStatus } from "@/lib/types";
import type {
  CrowdLevel,
  CurrentBloomStatus,
  CurrentOperationalStatus,
  OperationalStatus,
  PartnerPackage,
  PartnerStatsDay,
} from "./types";

/** Haalt de meest recente operationele status voor één partner_location op. */
export async function getCurrentOperationalStatus(
  partnerLocationId: string,
): Promise<CurrentOperationalStatus | null> {
  const { data, error } = await supabase
    .from("current_operational_status")
    .select("*")
    .eq("partner_location_id", partnerLocationId)
    .maybeSingle<CurrentOperationalStatus>();
  if (error) return null;
  return data;
}

/**
 * Bloeistatus zoals bezoekers hem zien (locations.bloom_status), met tijd en
 * opmerking van de laatste regel in bloom_updates (kan ook een gebruiker of
 * de nachtelijke doorschuif zijn).
 */
export async function getCurrentBloomStatus(locationId: string): Promise<CurrentBloomStatus | null> {
  const [loc, last] = await Promise.all([
    supabase.from("locations").select("bloom_status").eq("id", locationId).maybeSingle<{ bloom_status: string | null }>(),
    supabase
      .from("current_bloom_status")
      .select("notes, updated_at")
      .eq("location_id", locationId)
      .maybeSingle<{ notes: string | null; updated_at: string }>(),
  ]);
  if (loc.error) return null;
  const status = isBloomStatus(loc.data?.bloom_status) ? loc.data.bloom_status : null;
  return {
    status,
    // Een opmerking hoort bij de melding; na het leegmaken van de status niet meer tonen
    notes:      status ? last.data?.notes ?? null : null,
    updated_at: last.data?.updated_at ?? null,
  };
}

export async function insertOperationalUpdate(input: {
  partnerLocationId: string;
  status:            OperationalStatus;
  crowdLevel:        CrowdLevel | null;
  notes:             string | null;
  createdBy:         string;
}): Promise<void> {
  const { error } = await supabase.from("operational_updates").insert({
    partner_location_id: input.partnerLocationId,
    status:              input.status,
    crowd_level:         input.crowdLevel,
    notes:               input.notes,
    created_by:          input.createdBy,
  });
  if (error) throw new Error(error.message);
}

export type PartnerBloomResult = "ok" | "off_season" | "too_often" | "error";

/** Meldt de bloeistatus van een eigen bloemenveld (Supabase-functie partner_report_bloom). */
export async function reportPartnerBloom(input: {
  partnerLocationId: string;
  status:            BloomStatus;
  notes:             string | null;
}): Promise<PartnerBloomResult> {
  const { data, error } = await supabase.rpc("partner_report_bloom", {
    p_partner_location_id: input.partnerLocationId,
    p_status:              input.status,
    p_notes:               input.notes,
  });
  if (error) return "error";
  return data === "ok" || data === "off_season" || data === "too_often" ? data : "error";
}

/** Dagtotalen (weergaven, tikken, routes) van de eigen partner; null bij een fout. */
export async function getPartnerStats(partnerId: string, from: string, to: string): Promise<PartnerStatsDay[] | null> {
  const { data, error } = await supabase.rpc("partner_stats", {
    p_partner_id: partnerId,
    p_from:       from,
    p_to:         to,
  });
  if (error) return null;
  // bigint komt als getal of tekst terug, afhankelijk van de grootte
  return ((data ?? []) as Record<keyof PartnerStatsDay, string | number>[]).map((r) => ({
    day:            String(r.day),
    card_views:     Number(r.card_views),
    cta_clicks:     Number(r.cta_clicks),
    routes_started: Number(r.routes_started),
    shown_on_route: Number(r.shown_on_route),
  }));
}

/** Pakketten van de eigen partner (RLS), nieuwste looptijd eerst; null bij een fout. */
export async function getPartnerPackages(partnerId: string): Promise<PartnerPackage[] | null> {
  const { data, error } = await supabase
    .from("partner_subscriptions")
    .select("tier, paid_at, starts_at, ends_at")
    .eq("partner_id", partnerId)
    .order("starts_at", { ascending: false });
  if (error) return null;
  return (data ?? []) as PartnerPackage[];
}

/** Slaat de aanbieding op via de route handler (alleen met actief Premium-pakket). */
export async function savePartnerOffer(partnerId: string, offer: string): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return false;
  const res = await fetch("/api/partner/offer", {
    method:  "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body:    JSON.stringify({ partnerId, offer }),
  }).catch(() => null);
  return !!res?.ok;
}
