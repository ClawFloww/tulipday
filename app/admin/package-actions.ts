"use server";

// Server actions voor partnerpakketten (tabel partner_subscriptions) in /admin.
// Alleen hier wordt geschreven, met de service role. De lijstprijs komt uit
// lib/partnerPackages.ts op basis van de tier, nooit van de client; het bedrag
// rekent de database uit (generated column amount_cents).

import { createAdminClient } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/adminAuth";
import { PACKAGE_PRICE_CENTS, isPackageTier } from "@/lib/partnerPackages";
import type { AdminPackageData, AdminPackageInput } from "@/lib/partner/types";

type Res = { error?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Seizoenen, partners en de pakketten van het gekozen (standaard: actieve) seizoen. */
export async function adminGetPackages(seasonId?: string): Promise<AdminPackageData> {
  requireAdmin();
  const sb = createAdminClient();

  const [{ data: seasons, error: sErr }, { data: partners, error: pErr }] = await Promise.all([
    sb.from("seasons").select("id, year, starts_at, ends_at, is_active").order("year", { ascending: false }),
    sb.from("partners").select("id, name, active").order("name"),
  ]);
  if (sErr) throw sErr;
  if (pErr) throw pErr;

  const season = (seasons ?? []).find((s) => s.id === seasonId)
    ?? (seasons ?? []).find((s) => s.is_active)
    ?? (seasons ?? [])[0]
    ?? null;

  let packages: AdminPackageData["packages"] = [];
  if (season) {
    const { data, error } = await sb
      .from("partner_subscriptions")
      .select("id, partner_id, tier, list_price_cents, discount_percent, amount_cents, is_founding, paid_at, starts_at, ends_at, invoice_ref")
      .eq("season_id", season.id);
    if (error) throw error;
    packages = (data ?? []) as AdminPackageData["packages"];
  }

  return {
    seasons:  (seasons ?? []) as AdminPackageData["seasons"],
    seasonId: season?.id ?? null,
    partners: (partners ?? []) as AdminPackageData["partners"],
    packages,
  };
}

/** Maakt of wijzigt het pakket van een partner in een seizoen. */
export async function adminSavePackage(input: AdminPackageInput): Promise<Res> {
  requireAdmin();
  if (!isPackageTier(input.tier)) return { error: "Onbekend pakket." };
  const discount = Math.round(Number(input.discountPercent));
  if (!Number.isFinite(discount) || discount < 0 || discount > 100) return { error: "Korting moet tussen 0 en 100% liggen." };
  if (!DATE_RE.test(input.startsAt) || !DATE_RE.test(input.endsAt)) return { error: "Vul een geldige looptijd in." };
  if (input.endsAt < input.startsAt) return { error: "De einddatum ligt vóór de startdatum." };

  const sb = createAdminClient();
  const { error } = await sb.from("partner_subscriptions").upsert(
    {
      partner_id:       input.partnerId,
      season_id:        input.seasonId,
      tier:             input.tier,
      list_price_cents: PACKAGE_PRICE_CENTS[input.tier],
      discount_percent: discount,
      is_founding:      input.isFounding,
      starts_at:        input.startsAt,
      ends_at:          input.endsAt,
      invoice_ref:      input.invoiceRef?.trim() || null,
    },
    { onConflict: "partner_id,season_id" },
  );
  return error ? { error: error.message } : {};
}

export async function adminSetPackagePaid(id: string, paid: boolean): Promise<Res> {
  requireAdmin();
  const sb = createAdminClient();
  const { error } = await sb
    .from("partner_subscriptions")
    .update({ paid_at: paid ? new Date().toISOString() : null })
    .eq("id", id);
  return error ? { error: error.message } : {};
}

export async function adminDeletePackage(id: string): Promise<Res> {
  requireAdmin();
  const sb = createAdminClient();
  const { error } = await sb.from("partner_subscriptions").delete().eq("id", id);
  return error ? { error: error.message } : {};
}
