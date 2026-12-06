"use server";

import { createAdminClient } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/adminAuth";
import { LocationPhoto, PhotoStatus } from "@/lib/types";

// "reported" = goedgekeurd maar door een bezoeker gemeld (en daardoor verborgen)
export type AdminPhotoTab = PhotoStatus | "reported";

export async function adminGetPhotos(tab: AdminPhotoTab): Promise<LocationPhoto[]> {
  requireAdmin();
  const sb = createAdminClient();
  let q = sb
    .from("location_photos")
    .select("*, locations(title)")
    .eq("status", tab === "reported" ? "approved" : tab);
  if (tab === "reported") q = q.eq("is_reported", true);
  if (tab === "approved") q = q.eq("is_reported", false);
  const { data, error } = await q
    .order("uploaded_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as LocationPhoto[];
}

export async function adminGetPendingCount(): Promise<number> {
  requireAdmin();
  const sb = createAdminClient();
  const { count } = await sb
    .from("location_photos")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  return count ?? 0;
}

export async function adminGetReportedCount(): Promise<number> {
  requireAdmin();
  const { count } = await createAdminClient()
    .from("location_photos")
    .select("*", { count: "exact", head: true })
    .eq("status", "approved")
    .eq("is_reported", true);
  return count ?? 0;
}

/** Melding ongegrond: de foto wordt weer zichtbaar. */
export async function adminDismissReport(id: string): Promise<void> {
  requireAdmin();
  const { error } = await createAdminClient()
    .from("location_photos")
    .update({ is_reported: false, report_reason: null, reported_at: null })
    .eq("id", id);
  if (error) throw error;
}

export async function adminApprovePhoto(id: string): Promise<void> {
  requireAdmin();
  const sb = createAdminClient();

  const { error } = await sb
    .from("location_photos")
    .update({ status: "approved", approved_at: new Date().toISOString(), approved_by: "admin" })
    .eq("id", id);
  if (error) throw error;
  // De bloeistatus volgt niet meer uit goedgekeurde foto's: die komt uit
  // meldingen (report_bloom), partners en de Bloei-tab, allemaal gelogd.
}

export async function adminRejectPhoto(id: string, reason: string): Promise<void> {
  requireAdmin();
  const sb = createAdminClient();
  const { error } = await sb
    .from("location_photos")
    .update({ status: "rejected", rejection_reason: reason })
    .eq("id", id);
  if (error) throw error;
}

export async function adminEnsurePhotoBucket(): Promise<void> {
  requireAdmin();
  const sb = createAdminClient();
  const { data: buckets } = await sb.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === "location-photos");
  if (!exists) {
    await sb.storage.createBucket("location-photos", {
      public: true,
      allowedMimeTypes: ["image/jpeg", "image/webp", "image/heic"],
      fileSizeLimit: 8 * 1024 * 1024,
    });
  }
}
