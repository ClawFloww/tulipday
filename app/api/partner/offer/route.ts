import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { packageStatus } from "@/lib/partnerPackages";
import { bearerToken, getUserFromToken } from "@/lib/supabase-server-auth";

// Aanbieding van een Premium-partner opslaan (partners.offer_text). Partners
// hebben geen schrijfrechten op partners; deze handler controleert wie het
// vraagt en schrijft daarna met de service role.

const MAX_LENGTH = 140;

export async function POST(req: NextRequest) {
  const admin = createAdminClient();
  const user = await getUserFromToken(admin, bearerToken(req));
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const partnerId = typeof body.partnerId === "string" ? body.partnerId : "";
  const offer = typeof body.offer === "string" ? body.offer.trim() : "";
  if (!partnerId) return NextResponse.json({ error: "Missing partner" }, { status: 400 });
  if (offer.length > MAX_LENGTH) return NextResponse.json({ error: "Offer too long" }, { status: 400 });

  // Gebruiker hoort bij deze (actieve) partner
  const { data: link } = await admin
    .from("partner_users")
    .select("partner_id, partners!inner ( active )")
    .eq("user_id", user.id)
    .eq("partner_id", partnerId)
    .maybeSingle();
  const partner = link?.partners as { active: boolean } | { active: boolean }[] | undefined;
  const active = Array.isArray(partner) ? partner[0]?.active : partner?.active;
  if (!link || !active) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  // Alleen met een actief, betaald Premium-pakket
  const { data: subs } = await admin
    .from("partner_subscriptions")
    .select("tier, paid_at, starts_at, ends_at")
    .eq("partner_id", partnerId)
    .eq("tier", "premium");
  if (!(subs ?? []).some((s) => packageStatus(s) === "active")) {
    return NextResponse.json({ error: "No active Premium package" }, { status: 403 });
  }

  const { error } = await admin.from("partners").update({ offer_text: offer || null }).eq("id", partnerId);
  if (error) return NextResponse.json({ error: "Save failed" }, { status: 500 });
  return NextResponse.json({ offer: offer || null });
}
