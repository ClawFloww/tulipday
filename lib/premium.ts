import { currentUserId, ensureUser } from "@/lib/auth";
import { IS_NATIVE_BUILD } from "@/lib/links";
import { supabase } from "@/lib/supabase";

export const FREE_LOCATION_LIMIT = 10;
/**
 * De seizoenspas is alleen op de website te koop (Stripe). Apple en Google
 * staan in de app geen andere betaling dan hun eigen in-app aankoop toe, en
 * ook geen knoppen of prijzen die ernaar verwijzen. In de app dus geen
 * kooproute; wie de pas op de website kocht, heeft hem via zijn account ook daar.
 */
export const CAN_BUY_PREMIUM = !IS_NATIVE_BUILD;
export const FREE_ROUTE_LIMIT = 2;
export const PREMIUM_FEATURES = ["All locations", "All routes", "Bloom alerts", "Offline mode", "Exclusive routes"];

// ─── Prijzen ────────────────────────────────────────────────────────────────
// Enige plek voor de prijzen in de UI. Het bedrag dat echt betaald wordt staat
// in Stripe (STRIPE_PRICE_SEASON_PASS / STRIPE_PRICE_DAY_PASS); in de app straks
// uit de store. Deze waarden zijn alleen de weergave en de fallback.
export const SEASON_PASS_PRICE = 7.99; // geldig tot het einde van het bloeiseizoen
export const DAY_PASS_PRICE    = 2.99; // geldig tot 23:59 (Europe/Amsterdam)
/** Fallback als de tabel `seasons` niet te lezen is. */
export const CURRENT_SEASON_YEAR = 2027;

export type PassType = "season" | "day";

/** Formatteer euro-bedrag in NL-stijl (komma als decimaal scheidingsteken). */
export function formatPriceEur(amount: number): string {
  return `€${amount.toFixed(2).replace(".", ",")}`;
}

// ─── Premium-status ─────────────────────────────────────────────────────────
// De bron van waarheid is de tabel `entitlements` (alleen schrijfbaar door de
// server). Lokaal bewaren we de vervaltijd als cache, zodat de UI direct en
// offline klopt; refreshPremium() werkt die cache bij.

// Cache: het moment (ISO) tot wanneer de pas geldig is
const PREMIUM_CACHE_KEY = "tulipday_premium_until";
const OLD_CACHE_KEY     = "tulipday_premium_season"; // oud formaat: alleen het jaartal

/** Laatst bekende status (cache) — direct beschikbaar, ook offline. */
export function isPremium(): boolean {
  if (typeof window === "undefined") return false;
  const until = Date.parse(localStorage.getItem(PREMIUM_CACHE_KEY) ?? "");
  return Number.isFinite(until) && until > Date.now();
}

/** Haal de actuele status op bij de server en werk de cache bij. */
export async function refreshPremium(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  // Wie nog de oude lokale vlag heeft, krijgt een account zodat een eerdere
  // Stripe-aankoop via claim_legacy_session kan meeverhuizen
  const hasLegacyFlag = localStorage.getItem("tulipday_premium") === "true";
  const userId = hasLegacyFlag ? await ensureUser() : await currentUserId();
  if (!userId) return isPremium(); // geen account of offline: houd de cache aan

  const { data, error } = await supabase.rpc("my_active_pass");
  if (error) return isPremium();

  const pass = (data as { product: string; valid_until: string }[] | null)?.[0];
  if (pass) localStorage.setItem(PREMIUM_CACHE_KEY, pass.valid_until);
  else localStorage.removeItem(PREMIUM_CACHE_KEY);
  localStorage.removeItem(OLD_CACHE_KEY);
  localStorage.removeItem("tulipday_premium"); // oude, onbeveiligde vlag
  return !!pass;
}
