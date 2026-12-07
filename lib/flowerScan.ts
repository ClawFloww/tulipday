// Bloemenscanner: soortsleutels, controle van het AI-antwoord en de client.
// Bij een bollenbloem komen de weetjes uit messages/*.json (scan.bulb.<key>),
// nooit van de AI; bij andere bloemen tonen we de AI-weetjes.

import { ensureUser } from "@/lib/auth";
import { BLOOM_RANK, isBloomStatus } from "@/lib/bloomStatus";
import { distanceKm, distanceM } from "@/lib/geo";
import { apiUrl } from "@/lib/links";
import { flowerKeysOf } from "@/lib/routeLabels";
import { supabase } from "@/lib/supabase";

import type { BloomStatus } from "@/lib/types";

export const BULB_KEYS = [
  "tulip", "hyacinth", "daffodil", "crocus", "muscari", "iris",
  "fritillaria", "allium", "lily", "dahlia", "anemone",
] as const;

export type BulbKey = typeof BULB_KEYS[number];
export type ScanConfidence = "low" | "medium" | "high";

export type ScanResult = {
  isFlower: boolean;
  bulbKey: BulbKey | null;
  commonName: string;
  scientificName: string | null;
  confidence: ScanConfidence;
  facts: string[];
};

const CONFIDENCES: readonly ScanConfidence[] = ["low", "medium", "high"];
const MAX_FACTS = 3;

function toBulbKey(value: unknown): BulbKey | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  return (BULB_KEYS as readonly string[]).includes(key) ? (key as BulbKey) : null;
}

/** Leest het (vrije-tekst) antwoord van de AI; null als het niet klopt. */
export function parseScanResult(raw: string): ScanResult | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;

  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    if (!parsed || typeof parsed !== "object") return null;
    data = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (typeof data.isFlower !== "boolean") return null;
  if (typeof data.commonName !== "string" || !data.commonName.trim()) return null;
  if (!CONFIDENCES.includes(data.confidence as ScanConfidence)) return null;

  const bulbKey = toBulbKey(data.bulbKey);
  const facts = bulbKey || !Array.isArray(data.facts)
    ? []
    : data.facts
        .filter((f): f is string => typeof f === "string" && f.trim() !== "")
        .slice(0, MAX_FACTS);

  return {
    isFlower: data.isFlower,
    bulbKey,
    commonName: data.commonName.trim(),
    scientificName: typeof data.scientificName === "string" && data.scientificName.trim()
      ? data.scientificName.trim()
      : null,
    confidence: data.confidence as ScanConfidence,
    facts,
  };
}

// ─── Client ─────────────────────────────────────────────────────────────────

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; reason: "invalid_image" | "too_many_scans" | "offline" | "error" };

const MAX_SIDE_PX = 1024;

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(binary);
}

/** Verkleint de foto en laat hem herkennen door /api/flower-scan. */
export async function scanFlower(file: File, locale: string): Promise<ScanOutcome> {
  if (!file.type.startsWith("image/")) return { ok: false, reason: "invalid_image" };

  let image: string;
  try {
    // Dynamisch: deze module wordt ook door de API-route (server) geïmporteerd.
    const { default: imageCompression } = await import("browser-image-compression");
    const jpeg = await imageCompression(file, {
      maxWidthOrHeight: MAX_SIDE_PX,
      maxSizeMB: 0.4,
      initialQuality: 0.85,
      fileType: "image/jpeg",
      // Geen web worker: die laadt de bibliotheek standaard van een CDN (derde partij).
      useWebWorker: false,
    });
    image = await toBase64(jpeg);
  } catch {
    return { ok: false, reason: "invalid_image" };
  }

  await ensureUser();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, reason: "error" };

  let res: Response;
  try {
    res = await fetch(apiUrl("/api/flower-scan"), {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ image, locale }),
    });
  } catch {
    return { ok: false, reason: "offline" };
  }

  if (res.status === 429) return { ok: false, reason: "too_many_scans" };
  if (res.status === 400) return { ok: false, reason: "invalid_image" };
  if (!res.ok) return { ok: false, reason: "error" };

  const result = parseScanResult(await res.text());
  return result ? { ok: true, result } : { ok: false, reason: "error" };
}

// ─── Nu in bloei ────────────────────────────────────────────────────────────

export type BloomingField = {
  id: string;
  slug: string;
  title: string;
  bloom_status: BloomStatus;
  latitude: number;
  longitude: number;
};

const MAX_FIELDS = 3;

/** Bollenvelden van deze soort met een bloeistatus; dichtstbij of mooiste eerst. */
export async function fetchBloomingFields(
  key: BulbKey,
  from?: { lat: number; lng: number },
): Promise<BloomingField[]> {
  const { data } = await supabase
    .from("locations")
    .select("id, slug, title, flower_type, bloom_status, latitude, longitude")
    .eq("is_active", true)
    .eq("category", "flower_field")
    .not("bloom_status", "is", null);

  const rows = (data ?? []) as (Omit<BloomingField, "bloom_status"> & {
    flower_type: string | null;
    bloom_status: string | null;
  })[];

  const fields: BloomingField[] = rows
    .filter((r) => isBloomStatus(r.bloom_status) && flowerKeysOf(r.flower_type).includes(key))
    .map(({ id, slug, title, bloom_status, latitude, longitude }) =>
      ({ id, slug, title, bloom_status: bloom_status as BloomStatus, latitude, longitude }));

  const sorted = from
    ? fields.sort((a, b) =>
        distanceKm(from.lat, from.lng, a.latitude, a.longitude) -
        distanceKm(from.lat, from.lng, b.latitude, b.longitude))
    : fields.sort((a, b) => BLOOM_RANK[a.bloom_status] - BLOOM_RANK[b.bloom_status]);

  return sorted.slice(0, MAX_FIELDS);
}

// ─── Het veld waar je staat ─────────────────────────────────────────────────

/** Binnen deze afstand "sta je bij" een bloemenveld. */
export const NEAR_FIELD_M = 200;

export type NearField = { id: string; title: string; distanceM: number };

/** Het dichtstbijzijnde actieve bloemenveld binnen NEAR_FIELD_M, of null. */
export async function nearestField(pos: { lat: number; lng: number }): Promise<NearField | null> {
  const { data, error } = await supabase
    .from("locations")
    .select("id, title, latitude, longitude")
    .eq("is_active", true)
    .eq("category", "flower_field");
  if (error || !data) return null;

  let best: NearField | null = null;
  for (const r of data as { id: string; title: string; latitude: number; longitude: number }[]) {
    const d = distanceM(pos.lat, pos.lng, r.latitude, r.longitude);
    if (d <= NEAR_FIELD_M && (!best || d < best.distanceM)) best = { id: r.id, title: r.title, distanceM: d };
  }
  return best;
}
