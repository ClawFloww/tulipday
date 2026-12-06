"use client";

// Anonieme tellingen voor het partnerportaal (tabel partner_events). Er gaat
// geen gebruikers- of sessie-ID mee; de Supabase-functie track_partner_event
// zoekt zelf de partner bij de locatie. Alleen voor plekken van een actieve
// partner (view partner_tracked_locations) wordt iets verstuurd.

import { useEffect, type RefObject } from "react";
import { supabase } from "@/lib/supabase";

export type PartnerEventType = "card_viewed" | "cta_clicked" | "route_started" | "shown_on_route";
export type PartnerCta = "call" | "website" | "reserve" | "directions";
export type PartnerEventSource = "swipe" | "map" | "route" | "list" | "detail";

interface TrackOptions {
  cta?:    PartnerCta;
  source?: PartnerEventSource;
}

// Weergaven tellen maximaal 1× per plek per app-sessie, zodat heen-en-weer
// swipen of een lijst opnieuw openen de cijfers niet opblaast.
const seenThisSession = new Set<string>();

// Eén keer per sessie ophalen welke plekken bij een partner horen
let trackedLocations: Promise<Set<string>> | null = null;

function loadTrackedLocations(): Promise<Set<string>> {
  trackedLocations ??= Promise.resolve(
    supabase.from("partner_tracked_locations").select("location_id"),
  ).then(
    // Mislukt (offline, view nog niet aangemaakt)? Deze sessie niets meer versturen.
    ({ data }) => new Set((data ?? []).map((r: { location_id: string }) => r.location_id)),
    () => new Set<string>(),
  );
  return trackedLocations;
}

export function trackPartnerEvent(
  locationId: string,
  type: PartnerEventType,
  opts: TrackOptions = {},
): void {
  if (type === "card_viewed" || type === "shown_on_route") {
    const key = `${type}:${locationId}`;
    if (seenThisSession.has(key)) return;
    seenThisSession.add(key);
  }

  void loadTrackedLocations().then((ids) => {
    if (!ids.has(locationId)) return;
    return supabase.rpc("track_partner_event", {
      p_location_id: locationId,
      p_event_type:  type,
      p_cta:         opts.cta ?? null,
      p_source:      opts.source ?? null,
    });
  });
}

/**
 * Logt "card_viewed" zodra minstens 60% van de kaart in beeld is.
 * Gebruik: const ref = useRef<HTMLDivElement>(null); usePartnerImpression(ref, location.id, "swipe");
 */
export function usePartnerImpression(
  ref: RefObject<HTMLElement | null>,
  locationId: string | null | undefined,
  source: PartnerEventSource,
  enabled = true,
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !locationId || !enabled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackPartnerEvent(locationId, "card_viewed", { source });
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, locationId, source, enabled]);
}
