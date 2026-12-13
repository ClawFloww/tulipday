/**
 * Lightweight privacy-respecting analytics.
 * Stores anonymous events in Supabase — no PII, session-UUID only.
 * All calls are fire-and-forget; errors are silently swallowed.
 */

import { supabase } from "@/lib/supabase";
import { getOrCreateSessionId } from "@/lib/session";

export type EventName =
  | "location_view"        // swipe card shown / detail page opened
  | "location_detail"      // detail page fully loaded
  | "swipe_right"          // card swiped right / visit button
  | "swipe_left"           // card swiped left / skip button
  | "share"                // share button tapped
  | "save"                 // save/unsave toggled
  | "photo_upload"         // photo upload completed
  | "navigate"             // navigate to maps tapped
  | "filter_applied"       // discover filter chip selected
  | "nav_start"            // in-app navigation started
  | "nav_stop"             // navigation stopped before the end
  | "nav_reroute"          // off route → new route calculated
  | "nav_finish"           // end of the route reached
  | "bike_rental_open"     // fietsverhuurlijst geopend (Home)
  | "bike_rental_click"    // verhuurder in de lijst aangetikt
  | "website_click"        // website van een locatie geopend (properties.category, source)
  | "ticket_click"         // officiële kaartverkoop van een locatie geopend (properties.category, source)
  | "flower_scan";         // bloemenscan klaar (properties.result, key, confidence)

export type EventProperties = Record<string, string | number | boolean | null>;

const queue: Array<{ event_name: EventName; properties: EventProperties }> = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(flush, 2000);
}

async function flush() {
  flushTimer = null;
  if (queue.length === 0) return;
  const events = queue.splice(0);
  const sessionId = getOrCreateSessionId();
  const rows = events.map((e) => ({
    session_id: sessionId,
    event_name: e.event_name,
    properties: e.properties,
  }));
  // Fire and forget — don't await so callers are never blocked
  supabase.from("page_events").insert(rows).then(() => {});
}

export function track(event: EventName, properties: EventProperties = {}): void {
  queue.push({ event_name: event, properties });
  scheduleFlush();
}

/** Wachtrij nu versturen, zonder de gebruikelijke 2 s wachten (bijv. bij pagehide). */
export function flushNow(): void {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  flush();
}
