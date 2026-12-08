"use client";

// Welke plekken een actief, betaald partnerpakket hebben (view
// partner_listings). Eén keer per app-sessie ophalen; verlopen pakketten
// staan er vanzelf niet meer in.

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { isPackageTier, type PackageTier } from "@/lib/partnerPackages";

export type PartnerListing = { tier: PackageTier; offer: string | null };
export type PartnerListings = Map<string, PartnerListing>;

let listings: Promise<PartnerListings> | null = null;

export function loadPartnerListings(): Promise<PartnerListings> {
  listings ??= Promise.resolve(
    supabase.from("partner_listings").select("location_id, tier, offer_text"),
  ).then(
    ({ data }) => {
      const map: PartnerListings = new Map();
      for (const r of (data ?? []) as { location_id: string; tier: string; offer_text: string | null }[]) {
        if (isPackageTier(r.tier)) map.set(r.location_id, { tier: r.tier, offer: r.offer_text });
      }
      return map;
    },
    // Offline of view nog niet aangemaakt: geen extra's tonen
    () => new Map(),
  );
  return listings;
}

/** Plus en Premium krijgen het label "Partner" en extra plekken in de app. */
export function isHighlighted(listing: PartnerListing | undefined): boolean {
  return listing?.tier === "plus" || listing?.tier === "premium";
}

export function usePartnerListings(): PartnerListings {
  const [map, setMap] = useState<PartnerListings>(() => new Map());
  useEffect(() => {
    let cancelled = false;
    loadPartnerListings().then((m) => { if (!cancelled) setMap(m); });
    return () => { cancelled = true; };
  }, []);
  return map;
}
