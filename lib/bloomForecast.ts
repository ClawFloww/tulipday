// Bloeivoorspelling per bloemenveld.
//
// Basis: graaddagen (som van de daggemiddelde temperatuur boven 0 °C vanaf
// 1 februari). Een soort staat in de piek als de som zijn drempel haalt.
// Voorbij de weersverwachting rekenen we door met het maandgemiddelde.
// Daarna schuift de datum op met recente bloeimeldingen van het veld zelf en
// van velden in de buurt; hoe meer meldingen, hoe hoger de betrouwbaarheid.
//
// Drempels zijn afgesteld op de KNMI-klimaatnormalen (De Bilt, 1991–2020):
// zo valt de tulpenpiek in een gemiddeld jaar rond 18 april, hyacint rond
// 8 april en narcis eind maart. De dagelijkse berekening staat in
// app/api/cron/bloom-forecast; de app leest alleen de tabel bloom_forecasts.

import { supabase } from "@/lib/supabase";
import type { BloomStatus } from "@/lib/types";

export type FlowerKind = "tulip" | "hyacinth" | "narcissus";
export type ForecastConfidence = "low" | "medium" | "high";

export interface BloomForecast {
  location_id:  string;
  peak_date:    string; // YYYY-MM-DD
  window_start: string;
  window_end:   string;
  confidence:   ForecastConfidence;
}

export interface DailyTemp {
  date: string; // YYYY-MM-DD
  mean: number; // °C, daggemiddelde
}

export interface BloomReportInput {
  phase:      string;  // bloom_phase: not_yet | first_buds | starting | peak | fading
  created_at: string;  // ISO-tijd
  distanceKm: number;  // 0 = het veld zelf
}

/** Gemiddelde dagtemperatuur per maand (KNMI De Bilt 1991–2020), °C. */
export const MONTHLY_NORMAL_C: Record<number, number> = {
  1: 3.6, 2: 4.2, 3: 6.9, 4: 10.0, 5: 13.5, 6: 16.2, 7: 18.5,
};

/** Graaddagen vanaf 1 februari waarop de soort in de piek staat. */
export const PEAK_THRESHOLD: Record<FlowerKind, number> = { narcissus: 300, hyacinth: 400, tulip: 500 };

/** Halve breedte van het piekvenster in dagen. */
export const PEAK_HALF_WINDOW: Record<FlowerKind, number> = { narcissus: 4, hyacinth: 3, tulip: 3 };

/** Dagen tussen een melding en de piek, per gemelde fase. */
export const REPORT_OFFSET_DAYS: Record<string, number> = {
  not_yet: 14, first_buds: 10, starting: 5, peak: 2, fading: -4,
};

export const REPORT_MAX_AGE_DAYS = 10;
export const NEARBY_KM = 3;
const FIELD_WEIGHT   = 2;
const WEATHER_WEIGHT = 1;

// ── Datums (altijd als YYYY-MM-DD, gerekend in UTC om zomertijd te ontlopen) ──

function toUtc(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** Datum van vandaag in Nederland. */
export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(now);
}

// ── Rekenregels ───────────────────────────────────────────────────────────────

export function flowerKind(flowerType: string | null | undefined): FlowerKind {
  const t = (flowerType ?? "").toLowerCase();
  if (t.startsWith("hyac")) return "hyacinth";
  if (t.startsWith("narc") || t === "daffodil") return "narcissus";
  return "tulip"; // ook 'mixed' en onbekend: tulpen zijn de hoofdzaak
}

/**
 * Datum waarop de graaddagensom de drempel haalt. Dagen zonder meting
 * (ook na de verwachting) tellen met het maandgemiddelde.
 */
export function peakDateFromTemps(temps: DailyTemp[], threshold: number, year: number): string {
  const byDate = new Map(temps.map((t) => [t.date, t.mean]));
  let date = `${year}-02-01`;
  const last = `${year}-07-31`;
  let sum = 0;
  while (date < last) {
    const month = Number(date.slice(5, 7));
    const mean = byDate.get(date) ?? MONTHLY_NORMAL_C[month] ?? 0;
    sum += Math.max(0, mean);
    if (sum >= threshold) return date;
    date = addDays(date, 1);
  }
  return last;
}

/** Piekdatum per soort op basis van alleen het weer. */
export function weatherPeaks(temps: DailyTemp[], year: number): Record<FlowerKind, string> {
  return {
    tulip:     peakDateFromTemps(temps, PEAK_THRESHOLD.tulip, year),
    hyacinth:  peakDateFromTemps(temps, PEAK_THRESHOLD.hyacinth, year),
    narcissus: peakDateFromTemps(temps, PEAK_THRESHOLD.narcissus, year),
  };
}

/**
 * Voorspelling voor één veld: weerdatum, bijgesteld met meldingen van de
 * laatste 10 dagen (veld zelf telt dubbel, velden tot 3 km minder naarmate
 * ze verder weg liggen).
 */
export function forecastForLocation(input: {
  locationId:  string;
  flowerType:  string | null;
  weatherPeak: Record<FlowerKind, string>;
  reports:     BloomReportInput[];
  today:       string;
}): BloomForecast {
  const kind = flowerKind(input.flowerType);
  const base = input.weatherPeak[kind];

  let weightSum = WEATHER_WEIGHT;
  let shiftSum  = 0; // gewogen verschil met de weerdatum, in dagen
  let fieldReports = 0;
  let nearbyReports = 0;

  for (const r of input.reports) {
    const offset = REPORT_OFFSET_DAYS[r.phase];
    if (offset === undefined) continue;
    const reportDay = todayIso(new Date(r.created_at));
    const age = daysBetween(reportDay, input.today);
    if (age < 0 || age > REPORT_MAX_AGE_DAYS) continue;

    let weight: number;
    if (r.distanceKm === 0) { weight = FIELD_WEIGHT; fieldReports++; }
    else if (r.distanceKm <= NEARBY_KM) { weight = 1 - r.distanceKm / NEARBY_KM; nearbyReports++; }
    else continue;
    if (weight <= 0) continue;

    const estimate = addDays(reportDay, offset);
    shiftSum  += weight * daysBetween(base, estimate);
    weightSum += weight;
  }

  const peak = addDays(base, Math.round(shiftSum / weightSum));
  const half = PEAK_HALF_WINDOW[kind];
  const confidence: ForecastConfidence =
    fieldReports >= 2 ? "high" : fieldReports === 1 || nearbyReports > 0 ? "medium" : "low";

  return {
    location_id:  input.locationId,
    peak_date:    peak,
    window_start: addDays(peak, -half),
    window_end:   addDays(peak, half),
    confidence,
  };
}

// ── Weergave ──────────────────────────────────────────────────────────────────

export type ForecastLabel =
  | { key: "forecast.now_best" }
  | { key: "forecast.peak_in"; days: number }
  | { key: "forecast.past_peak" };

/** Tekstsleutel voor de voorspelling; een gemelde piek gaat altijd voor. */
export function forecastLabel(
  forecast: BloomForecast,
  bloomStatus: BloomStatus | null,
  today: string = todayIso(),
): ForecastLabel {
  if (bloomStatus === "peak") return { key: "forecast.now_best" };
  if (today < forecast.window_start) return { key: "forecast.peak_in", days: daysBetween(today, forecast.peak_date) };
  if (today > forecast.window_end)   return { key: "forecast.past_peak" };
  return { key: "forecast.now_best" };
}

/** Valt het piekvenster (deels) in de komende 7 dagen? */
export function isBestThisWeek(forecast: BloomForecast, today: string = todayIso()): boolean {
  return forecast.window_start <= addDays(today, 6) && forecast.window_end >= today;
}

/** Staat het veld vandaag of morgen in de piek, met redelijke zekerheid? (planner) */
export function isPeakSoon(forecast: BloomForecast | null | undefined, today: string = todayIso()): boolean {
  if (!forecast || forecast.confidence === "low") return false;
  return forecast.window_start <= addDays(today, 1) && forecast.window_end >= today;
}

// ── Ophalen ───────────────────────────────────────────────────────────────────

/** Voorspellingen per locatie-id. Een fout of lege tabel geeft een lege map. */
export async function fetchBloomForecasts(locationIds?: string[]): Promise<Map<string, BloomForecast>> {
  let query = supabase
    .from("bloom_forecasts")
    .select("location_id, peak_date, window_start, window_end, confidence");
  if (locationIds) query = query.in("location_id", locationIds);
  const { data, error } = await query;
  if (error || !data) return new Map();
  return new Map((data as BloomForecast[]).map((f) => [f.location_id, f]));
}
