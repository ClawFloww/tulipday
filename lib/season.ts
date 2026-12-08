import type { SupabaseClient } from "@supabase/supabase-js";

// Het passeizoen staat in de tabel `seasons` (migratie 20261208000000):
// de enige plek voor de datums. De bloeilogica (`isBloomSeason`) staat hier los van.

export type Season = {
  year: number;
  starts_at: string; // YYYY-MM-DD, Europe/Amsterdam
  ends_at: string;   // YYYY-MM-DD, laatste dag (t/m)
};

const TZ = "Europe/Amsterdam";

/** Het seizoen dat nu verkocht wordt (is_active), of null. */
export async function fetchActiveSeason(client: SupabaseClient): Promise<Season | null> {
  const { data, error } = await client
    .from("seasons")
    .select("year, starts_at, ends_at")
    .eq("is_active", true)
    .maybeSingle();
  if (error || !data) return null;
  return data as Season;
}

/** Kalenderdatum (YYYY-MM-DD) in Amsterdam op dit moment. */
export function amsterdamDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** Middernacht in Amsterdam aan het begin van deze dag, als UTC-moment. */
function amsterdamMidnight(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]),
  );
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess - (wall - guess));
}

/** Einde van de dag (23:59, Europe/Amsterdam) waarin `at` valt: het moment dat de volgende dag begint. */
export function endOfDayAmsterdam(at: Date): Date {
  const [y, m, d] = amsterdamDate(at).split("-").map(Number);
  return amsterdamMidnight(y, m, d + 1);
}

/** Einde van de laatste seizoensdag (Europe/Amsterdam). */
export function seasonEnd(season: Season): Date {
  const [y, m, d] = season.ends_at.split("-").map(Number);
  return amsterdamMidnight(y, m, d + 1);
}

/** Valt `at` (Amsterdamse kalenderdag) binnen het seizoen, grenzen inbegrepen? */
export function isWithinSeason(season: Season, at: Date = new Date()): boolean {
  const today = amsterdamDate(at);
  return today >= season.starts_at && today <= season.ends_at;
}
