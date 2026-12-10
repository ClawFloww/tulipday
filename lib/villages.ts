// De zeven kerndorpen van TulipDay. Locaties hebben geen dorp-kolom: een plek
// hoort bij het dorp uit zijn adres of titel, anders bij het dichtstbijzijnde
// dorpsmiddelpunt.

import { distanceM } from "@/lib/geo";

export type VillageId =
  | "lisse" | "hillegom" | "sassenheim" | "noordwijkerhout" | "voorhout" | "de_zilk" | "noordwijk";

export type Village = { id: VillageId; name: string; lat: number; lng: number };

export const VILLAGES: readonly Village[] = [
  { id: "lisse",           name: "Lisse",           lat: 52.2553, lng: 4.5573 },
  { id: "hillegom",        name: "Hillegom",        lat: 52.2917, lng: 4.5783 },
  { id: "sassenheim",      name: "Sassenheim",      lat: 52.2250, lng: 4.5220 },
  { id: "noordwijkerhout", name: "Noordwijkerhout", lat: 52.2617, lng: 4.4931 },
  { id: "voorhout",        name: "Voorhout",        lat: 52.2210, lng: 4.4850 },
  { id: "de_zilk",         name: "De Zilk",         lat: 52.2986, lng: 4.5361 },
  { id: "noordwijk",       name: "Noordwijk",       lat: 52.2400, lng: 4.4460 },
];

export const DEFAULT_VILLAGE: VillageId = "lisse";

export function isVillageId(value: unknown): value is VillageId {
  return VILLAGES.some((v) => v.id === value);
}

export function villageName(id: VillageId): string {
  return VILLAGES.find((v) => v.id === id)?.name ?? id;
}

/** Dichtstbijzijnde kerndorp bij een punt. */
export function nearestVillage(lat: number, lng: number): VillageId {
  let best: Village = VILLAGES[0];
  let bestDist = Infinity;
  for (const v of VILLAGES) {
    const d = distanceM(lat, lng, v.lat, v.lng);
    if (d < bestDist) { bestDist = d; best = v; }
  }
  return best.id;
}

// Hele woorden, zodat "Noordwijk" niet in "Noordwijkerhout" wordt gevonden
const VILLAGE_PATTERNS = VILLAGES.map((v) => ({ id: v.id, re: new RegExp(`(^|[^\\p{L}])${v.name}(?![\\p{L}])`, "iu") }));

/** Kerndorp dat in een tekst (adres, titel) genoemd wordt, of null. */
export function villageInText(text: string | null | undefined): VillageId | null {
  if (!text) return null;
  return VILLAGE_PATTERNS.find((p) => p.re.test(text))?.id ?? null;
}
