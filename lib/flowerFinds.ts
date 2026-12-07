// Mijn bloemen: elke herkende bloem uit de scanner komt in de verzameling.
// Op de server (flower_finds) alleen soort, naam, tijdstip en eventueel veld;
// de foto blijft als kleine miniatuur op het toestel (localStorage).

import { ensureUser } from "@/lib/auth";
import { BULB_KEYS } from "@/lib/flowerScan";
import { supabase } from "@/lib/supabase";

import type { BulbKey, ScanResult } from "@/lib/flowerScan";

export type FlowerFind = {
  bulbKey: BulbKey | null;
  commonName: string;
  locationId: string | null;
  foundAt: string;
};

export type Collection = {
  /** Eerste vondst per bollenbloem. */
  bulbs: Partial<Record<BulbKey, FlowerFind>>;
  /** Andere bloemen, uniek op naam, nieuwste eerst. */
  others: FlowerFind[];
  /** Aantal gevonden bollenbloemen (van BULB_KEYS.length). */
  count: number;
};

const MAX_NAME = 80;
const MILESTONES = [1, 5, BULB_KEYS.length] as const;
export type Milestone = typeof MILESTONES[number];

const PHOTOS_KEY = "tulipday_find_photos";
const THUMB_PX = 240;

export function summarize(finds: FlowerFind[]): Collection {
  const byTime = [...finds].sort((a, b) => a.foundAt.localeCompare(b.foundAt));
  const bulbs: Partial<Record<BulbKey, FlowerFind>> = {};
  const others = new Map<string, FlowerFind>();
  for (const f of byTime) {
    if (f.bulbKey) {
      bulbs[f.bulbKey] ??= f;
    } else {
      const key = f.commonName.trim().toLowerCase();
      others.delete(key); // opnieuw invoegen = nieuwste achteraan
      others.set(key, f);
    }
  }
  return { bulbs, others: Array.from(others.values()).reverse(), count: Object.keys(bulbs).length };
}

/** De mijlpaal die met deze vondst bereikt is, of null. */
export function milestoneReached(before: number, after: number): Milestone | null {
  return MILESTONES.find((m) => before < m && after >= m) ?? null;
}

/** Slaat een vondst op; gooit nooit (false bij een fout). */
export async function recordFind(result: ScanResult, locationId: string | null): Promise<boolean> {
  try {
    const userId = await ensureUser();
    if (!userId) return false;
    const { error } = await supabase.from("flower_finds").insert({
      user_id: userId,
      bulb_key: result.bulbKey,
      common_name: result.commonName.trim().slice(0, MAX_NAME),
      location_id: locationId,
    });
    return !error;
  } catch {
    return false;
  }
}

/** Eigen vondsten, oudste eerst; null als laden mislukt (niet te verwarren met "nog niets"). */
export async function fetchFinds(): Promise<FlowerFind[] | null> {
  try {
    const userId = await ensureUser();
    if (!userId) return null;
    const { data, error } = await supabase
      .from("flower_finds")
      .select("bulb_key, common_name, location_id, found_at")
      .eq("user_id", userId)
      .order("found_at", { ascending: true });
    if (error || !data) return null;
    return (data as { bulb_key: BulbKey | null; common_name: string; location_id: string | null; found_at: string }[])
      .map((r) => ({ bulbKey: r.bulb_key, commonName: r.common_name, locationId: r.location_id, foundAt: r.found_at }));
  } catch {
    return null;
  }
}

// ─── Miniaturen op het toestel ──────────────────────────────────────────────

export function findPhotos(): Partial<Record<BulbKey, string>> {
  try {
    const raw = localStorage.getItem(PHOTOS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Partial<Record<BulbKey, string>>) : {};
  } catch {
    return {};
  }
}

/** Wist de miniaturen (uitloggen of account verwijderen). */
export function clearFindPhotos(): void {
  try {
    localStorage.removeItem(PHOTOS_KEY);
  } catch {
    // Opslag niet beschikbaar: niets te wissen
  }
}

/** Bewaart een miniatuur van de eerste vondst van deze soort; faalt stil. */
export async function saveFindPhoto(key: BulbKey, photo: Blob): Promise<void> {
  try {
    const photos = findPhotos();
    if (photos[key]) return;
    photos[key] = await thumbnail(photo);
    localStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
  } catch {
    // Opslag vol of foto onleesbaar: de verzameling toont dan een icoon.
  }
}

async function thumbnail(photo: Blob): Promise<string> {
  const url = URL.createObjectURL(photo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    // Vierkant uitsnijden vanuit het midden
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = THUMB_PX;
    canvas.height = THUMB_PX;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("geen canvas");
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
      0, 0, THUMB_PX, THUMB_PX,
    );
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
