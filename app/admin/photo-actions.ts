"use server";

import { getAdminClient } from "@/lib/supabase-admin-client";
import { requireAdmin } from "@/lib/adminAuth";
import { LocationPhoto } from "@/lib/types";

export async function adminGetPhotos(status: string): Promise<LocationPhoto[]> {
  requireAdmin();
  const sb = getAdminClient();
  const { data, error } = await sb
    .from("location_photos")
    .select("*, locations(title)")
    .eq("status", status)
    .order("uploaded_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as LocationPhoto[];
}

export async function adminGetPendingCount(): Promise<number> {
  requireAdmin();
  const sb = getAdminClient();
  const { count } = await sb
    .from("location_photos")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  return count ?? 0;
}

export async function adminApprovePhoto(id: string): Promise<void> {
  requireAdmin();
  const sb = getAdminClient();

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
  const sb = getAdminClient();
  const { error } = await sb
    .from("location_photos")
    .update({ status: "rejected", rejection_reason: reason })
    .eq("id", id);
  if (error) throw error;
}

export async function adminEnsurePhotoBucket(): Promise<void> {
  requireAdmin();
  const sb = getAdminClient();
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
