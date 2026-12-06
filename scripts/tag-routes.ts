/**
 * Vult de filterlabels van routes aan op basis van wat er langs de routelijn ligt
 * en zet de afstandscategorie op basis van de lengte. Schrijft niets naar de
 * database: maakt een migratiebestand dat je in de Supabase SQL Editor draait.
 *
 *   npx tsx --env-file=.env.local scripts/tag-routes.ts <uitvoerbestand.sql>
 *
 * Regels (bestaande labels blijven altijd staan, er komt alleen iets bij):
 * - ≥ 40% van de route binnen 300 m van een bloemenveld → omgeving "Bloemenvelden", thema "Bloemen"
 * - ≥ 2 fotoplekken binnen 100 m                        → thema "Fotogeniek"
 * - ≥ 5 horecazaken binnen 100 m én ≥ 1 per 4 km        → thema "Culinair"
 * - ≥ 3 attracties binnen 150 m                         → thema "Cultuur"
 * - ≥ 3 attracties/fotoplekken binnen 150 m met kasteel, kerk, molen, ruïne,
 *   museum, landgoed, vuurtoren of buitenplaats in de naam → thema "Historisch"
 * - afstandscategorie opnieuw uit distance_km, per activiteit (zie DISTANCE_LIMITS)
 */
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

type RouteRow = {
  slug: string;
  activity: string | null;
  distance_km: number | null;
  geometry_points: [number, number][] | null;
  distance_category: string[] | null;
  environment: string[] | null;
  themes: string[] | null;
};
type LocationRow = { title: string; category: string; latitude: number; longitude: number };

// Grenzen in km: onder [0] Kort, onder [1] Middellang, anders Lang
const DISTANCE_LIMITS: Record<string, [number, number]> = {
  Wandelroute:       [5, 12],
  Mountainbikeroute: [10, 25],
  Fietsroute:        [20, 40],
  "E-Step Route":    [20, 40],
};
const HISTORIC = /kasteel|kerk|molen|ruïne|ruine|museum|landgoed|vuurtoren|buitenplaats/i;

function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111_320;
  const dLng = (lng2 - lng1) * 111_320 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  return Math.hypot(dLat, dLng);
}

/** Kortste afstand van een punt tot de lijn ([lat, lng][]), in meters. */
function distanceToLine(lat: number, lng: number, line: [number, number][]): number {
  const cosLat = Math.cos(lat * Math.PI / 180);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [aLat, aLng] = line[i - 1];
    const [bLat, bLng] = line[i];
    // Lokaal plat vlak in meters, met het punt als oorsprong
    const ax = (aLng - lng) * 111_320 * cosLat, ay = (aLat - lat) * 111_320;
    const bx = (bLng - lng) * 111_320 * cosLat, by = (bLat - lat) * 111_320;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return line.length === 1 ? metersBetween(lat, lng, line[0][0], line[0][1]) : best;
}

function distanceCategory(activity: string | null, km: number | null, current: string[]): string[] {
  if (km == null) return current;
  if (current.includes("Meerdaagse route")) return current;
  const [short, mid] = DISTANCE_LIMITS[activity ?? ""] ?? DISTANCE_LIMITS.Fietsroute;
  return [km < short ? "Kort" : km < mid ? "Middellang" : "Lang"];
}

function union(current: string[], extra: string[]): string[] {
  return [...current, ...extra.filter((x) => !current.includes(x))];
}

function sqlArray(values: string[]): string {
  return `ARRAY[${values.map((v) => `'${v.replace(/'/g, "''")}'`).join(", ")}]::text[]`;
}

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error("Geef een uitvoerbestand op");

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const [{ data: routes, error: rErr }, { data: locations, error: lErr }] = await Promise.all([
    sb.from("routes").select("slug, activity, distance_km, geometry_points, distance_category, environment, themes").eq("is_active", true),
    sb.from("locations").select("title, category, latitude, longitude").eq("is_active", true),
  ]);
  if (rErr || lErr) throw new Error((rErr ?? lErr)!.message);

  const lines: string[] = [];
  for (const route of (routes ?? []) as RouteRow[]) {
    const line = route.geometry_points ?? [];
    if (line.length === 0) continue;

    const all = (locations ?? []) as LocationRow[];
    const near = (category: string, maxM: number) =>
      all.filter((l) => l.category === category && distanceToLine(l.latitude, l.longitude, line) <= maxM);

    // Aandeel van de lijn (elk 5e punt) met een bloemenveld binnen 300 m
    const fields = all.filter((l) => l.category === "flower_field");
    const sample = line.filter((_, i) => i % 5 === 0);
    const fieldShare = sample.filter(([lat, lng]) =>
      fields.some((f) => metersBetween(lat, lng, f.latitude, f.longitude) <= 300)).length / sample.length;

    const km       = route.distance_km ?? 0;
    const photos   = near("photo_spot", 100);
    const food     = near("food", 100);
    const sights   = near("attraction", 150);
    const historic = [...sights, ...near("photo_spot", 150)].filter((l) => HISTORIC.test(l.title));

    const env: string[] = [];
    const themes: string[] = [];
    if (fieldShare >= 0.4) { env.push("Bloemenvelden"); themes.push("Bloemen"); }
    if (photos.length >= 2) themes.push("Fotogeniek");
    if (food.length >= 5 && food.length >= km / 4) themes.push("Culinair");
    if (sights.length >= 3) themes.push("Cultuur");
    if (historic.length >= 3) themes.push("Historisch");

    const oldEnv = route.environment ?? [];
    const oldThemes = route.themes ?? [];
    const oldDist = route.distance_category ?? [];
    const newEnv = union(oldEnv, env);
    const newThemes = union(oldThemes, themes);
    const newDist = distanceCategory(route.activity, route.distance_km, oldDist);

    const changed =
      newEnv.length !== oldEnv.length ||
      newThemes.length !== oldThemes.length ||
      newDist.join() !== oldDist.join();
    if (!changed) continue;

    console.log(
      `${route.slug} (${route.activity}, ${route.distance_km} km)\n` +
      `  omgeving: ${oldEnv.join(", ")} → ${newEnv.join(", ")}\n` +
      `  thema:    ${oldThemes.join(", ")} → ${newThemes.join(", ")}\n` +
      `  afstand:  ${oldDist.join(", ")} → ${newDist.join(", ")}`,
    );
    lines.push(
      `-- ${route.slug}\n` +
      `UPDATE routes SET environment = ${sqlArray(newEnv)}, themes = ${sqlArray(newThemes)}, ` +
      `distance_category = ${sqlArray(newDist)} WHERE slug = '${route.slug.replace(/'/g, "''")}';`,
    );
  }

  writeFileSync(
    out,
    "-- Filterlabels van routes aangevuld op basis van wat er langs de routelijn ligt\n" +
    "-- (bloemenvelden, fotoplekken, horeca, attracties) en afstandscategorie uit de\n" +
    "-- lengte per activiteit. Gegenereerd met scripts/tag-routes.ts.\n\n" +
    lines.join("\n\n") + "\n",
  );
  console.log(`\n${lines.length} routes aangepast → ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
