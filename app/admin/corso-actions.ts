"use server";

import { getAdminClient } from "@/lib/supabase-admin-client";
import { requireAdmin } from "@/lib/adminAuth";

type CorsoStatus = "pending" | "approved" | "rejected";

export async function adminGetCorsoPhotos(filter: CorsoStatus | "all") {
  requireAdmin();
  let q = getAdminClient().from("corso_photos").select("*").order("created_at", { ascending: false });
  if (filter !== "all") q = q.eq("status", filter);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function adminSetCorsoPhotoStatus(id: string, status: Exclude<CorsoStatus, "pending">): Promise<void> {
  requireAdmin();
  const { error } = await getAdminClient().from("corso_photos").update({ status }).eq("id", id);
  if (error) throw error;
}
