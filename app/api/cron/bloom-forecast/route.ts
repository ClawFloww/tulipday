// Dagelijkse bloeivoorspelling (Vercel Schedule "bloom-forecast", vercel.json).
// Haalt het weer van dit seizoen op bij Open-Meteo (gemeten + 16 dagen
// verwachting), rekent per bloemenveld de piekdatum uit en schrijft die naar
// bloom_forecasts. Buiten het seizoen (juni t/m januari) doet hij niets.
// Herhalen is onschuldig: elke run overschrijft dezelfde regels.

import { NextRequest, NextResponse } from "next/server";
import { isBloomSeason } from "@/lib/bloomStatus";
import {
  addDays, forecastForLocation, todayIso, weatherPeaks,
  type BloomReportInput, type DailyTemp, REPORT_MAX_AGE_DAYS,
} from "@/lib/bloomForecast";
import { distanceKm } from "@/lib/geo";
import { createAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

// Midden van de Bollenstreek (Lisse)
const LAT = 52.26;
const LNG = 4.56;

type OpenMeteoDaily = { daily?: { time?: string[]; temperature_2m_mean?: (number | null)[] } };

async function fetchTemps(url: string): Promise<DailyTemp[]> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const json = (await res.json()) as OpenMeteoDaily;
  const time = json.daily?.time ?? [];
  const mean = json.daily?.temperature_2m_mean ?? [];
  return time.flatMap((date, i) => (typeof mean[i] === "number" ? [{ date, mean: mean[i] as number }] : []));
}

async function seasonTemps(today: string): Promise<DailyTemp[]> {
  const year = today.slice(0, 4);
  const common = `latitude=${LAT}&longitude=${LNG}&daily=temperature_2m_mean&timezone=Europe%2FAmsterdam`;
  const archiveEnd = addDays(today, -6);
  const start = `${year}-02-01`;

  const [archive, forecast] = await Promise.all([
    archiveEnd >= start
      ? fetchTemps(`https://archive-api.open-meteo.com/v1/archive?${common}&start_date=${start}&end_date=${archiveEnd}`)
      : Promise.resolve([]),
    fetchTemps(`https://api.open-meteo.com/v1/forecast?${common}&past_days=7&forecast_days=16`),
  ]);

  // Metingen gaan voor op de verwachting
  const byDate = new Map<string, number>();
  for (const t of forecast) byDate.set(t.date, t.mean);
  for (const t of archive)  byDate.set(t.date, t.mean);
  return Array.from(byDate, ([date, mean]) => ({ date, mean }));
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isBloomSeason()) return NextResponse.json({ skipped: "off_season" });

  const today = todayIso();
  const sb = createAdminClient();

  const [temps, fieldsRes, reportsRes] = await Promise.all([
    seasonTemps(today),
    sb.from("locations")
      .select("id, latitude, longitude, flower_type")
      .eq("is_active", true)
      .eq("category", "flower_field"),
    sb.from("bloom_updates")
      .select("location_id, phase, created_at")
      .neq("source", "system")
      .gte("created_at", `${addDays(today, -REPORT_MAX_AGE_DAYS - 1)}T00:00:00Z`),
  ]);
  if (fieldsRes.error)  return NextResponse.json({ error: fieldsRes.error.message }, { status: 500 });
  if (reportsRes.error) return NextResponse.json({ error: reportsRes.error.message }, { status: 500 });

  type Field = { id: string; latitude: number; longitude: number; flower_type: string | null };
  type Report = { location_id: string; phase: string; created_at: string };
  const fields  = (fieldsRes.data ?? []) as Field[];
  const reports = (reportsRes.data ?? []) as Report[];
  const fieldById = new Map(fields.map((f) => [f.id, f]));
  const peaks = weatherPeaks(temps, Number(today.slice(0, 4)));

  const rows = fields.map((field) => {
    const inputs: BloomReportInput[] = [];
    for (const r of reports) {
      const at = fieldById.get(r.location_id);
      if (!at) continue;
      const d = r.location_id === field.id ? 0 : distanceKm(field.latitude, field.longitude, at.latitude, at.longitude);
      inputs.push({ phase: r.phase, created_at: r.created_at, distanceKm: d });
    }
    const f = forecastForLocation({
      locationId: field.id, flowerType: field.flower_type, weatherPeak: peaks, reports: inputs, today,
    });
    return { ...f, updated_at: new Date().toISOString() };
  });

  if (rows.length > 0) {
    const { error } = await sb.from("bloom_forecasts").upsert(rows, { onConflict: "location_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ updated: rows.length, days: temps.length, peaks });
}
