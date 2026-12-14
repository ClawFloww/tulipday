// Bloeiende velden op de navigatiekaart: een getekend veldje naast de weg dat
// duidelijker wordt naarmate je dichterbij komt. Van een veld is alleen een punt
// bekend, geen perceelgrens; het veldje ligt dus bij dat punt, langs de route en
// er nooit overheen. Pure functies; tekenen gebeurt in lib/navigation/bloomLayers.ts.

import { BLOOM_RANK } from "@/lib/bloomStatus";
import type { BloomStatus } from "@/lib/types";
import { distanceM, pointAt, project, type LngLat, type NavLine } from "./geometry";

export type BloomFieldInput = {
  id:     string;
  name:   string;
  lng:    number;
  lat:    number;
  status: BloomStatus | null;
};

export type BloomField = {
  id:      string;
  name:    string;
  center:  LngLat;
  /** Van het midden tot een hoek, in meters. */
  radius:  number;
  /** Vergroting van veld en tulpen, zie placeBloomFields. */
  scale:   number;
  /** Plekken langs de hoofdroute waar je het veld passeert, op volgorde. */
  passes:  number[];
  /** Welk deel van de tulpen te zien is (0–1). */
  density: number;
  /** Gesloten ring van het hele veldje. */
  ground:  LngLat[];
  beds:    { color: number; ring: LngLat[] }[];
  /** `rank` 0–1: hoe lager, hoe eerder de tulp verschijnt. */
  tulips:  { color: number; rank: number; point: LngLat }[];
};

/** Alleen velden die nu bloeien; begin van de bloei krijgt minder tulpen. */
const DENSITY: Partial<Record<BloomStatus, number>> = { peak: 1, blooming: 0.5 };

/** Zo ver van de route telt een veld nog mee. */
export const BLOOM_FIELD_MARGIN_M = 150;
export const BLOOM_COLOR_COUNT = 4;

const CLEARANCE_M   = 7;   // vrije ruimte tussen het veldje en de route
const MIN_GAP_M     = 10;
const DUPLICATE_M   = 60;  // dichterbij elkaar: één veldje
const LOCAL_M       = 200; // stuk route dat kan botsen met het veldje
const FULL_AT_M     = 40;
const BED_STEP_M    = 6;
const BED_WIDTH_M   = 4.2;
const TULIP_STEP_M  = 12;
// Lengte langs de weg × diepte; past de grote niet naast de route, dan kleiner
const SIZES = [[80, 42], [48, 30], [28, 18]] as const;

type XY = [number, number];

function segmentDistance([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function placeField(field: BloomFieldInput, density: number, line: NavLine, scale: number): BloomField | null {
  const origin: LngLat = [field.lng, field.lat];
  const near = project(line, origin);
  if (!near || near.offset > BLOOM_FIELD_MARGIN_M) return null;

  // Rekenen in meters rond het punt van het veld
  const ky = 111_320, kx = ky * Math.cos((field.lat * Math.PI) / 180);
  const toXY = ([lng, lat]: LngLat): XY => [(lng - field.lng) * kx, (lat - field.lat) * ky];
  const toLngLat = ([x, y]: XY): LngLat => [field.lng + x / kx, field.lat + y / ky];

  // Alle stukken route in de buurt, ook een tweede keer langskomen
  const local: [XY, XY][] = [];
  const visits: { from: number; to: number }[] = []; // aaneengesloten binnen de marge
  for (let i = 1; i < line.coords.length; i++) {
    const a = toXY(line.coords[i - 1]), b = toXY(line.coords[i]);
    const d = segmentDistance([0, 0], a, b);
    if (d < LOCAL_M) local.push([a, b]);
    if (d > BLOOM_FIELD_MARGIN_M) continue;
    const last = visits[visits.length - 1];
    if (last?.to === line.cum[i - 1]) last.to = line.cum[i];
    else visits.push({ from: line.cum[i - 1], to: line.cum[i] });
  }
  const passes = visits.flatMap((v) => project(line, origin, v.from, v.to)?.along ?? []);

  // u = langs de weg, n = van de weg af, richting het veld
  const from = toXY(pointAt(line, near.along - 30)), to = toXY(pointAt(line, near.along + 30));
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (length < 1) return null;
  const u: XY = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const road = toXY(near.point);
  const right: XY = [u[1], -u[0]];
  const side = right[0] * -road[0] + right[1] * -road[1] < 0 ? -1 : 1;

  const isClear = (corners: XY[]) => corners.every((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
    for (let s = 0; s < steps; s++) {
      const p: XY = [a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps];
      if (local.some(([c, d]) => segmentDistance(p, c, d) < CLEARANCE_M)) return false;
    }
    return true;
  });

  const bedStep = BED_STEP_M * scale, bedWidth = BED_WIDTH_M * scale, tulipStep = TULIP_STEP_M * scale;
  for (const [baseAlong, baseDepth] of SIZES) {
    const along = baseAlong * scale, depth = baseDepth * scale;
    const base = Math.max(MIN_GAP_M, near.offset - depth / 2);
    for (const extra of [0, 8, 16, 24]) {
      // Ligt het punt (bijna) op de weg, dan zegt de kant niets en mag de andere ook
      for (const sign of near.offset < 8 ? [side, -side] : [side]) {
        const at = (x: number, y: number): XY => [
          road[0] + u[0] * x + right[0] * sign * y,
          road[1] + u[1] * x + right[1] * sign * y,
        ];
        const half = along / 2, gap = base + extra;
        const rect = (x1: number, x2: number, y1: number, y2: number): XY[] => [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)];
        const outline = rect(-half, half, gap, gap + depth);
        if (!isClear(outline)) continue;

        const ring = (corners: XY[]) => [...corners, corners[0]].map(toLngLat);
        const beds: BloomField["beds"] = [];
        const tulips: BloomField["tulips"] = [];
        const rows = Math.floor(baseDepth / BED_STEP_M);
        for (let r = 0; r < rows; r++) {
          const y = gap + r * bedStep + (bedStep - bedWidth) / 2;
          const color = Math.floor(r / 2) % BLOOM_COLOR_COUNT;
          beds.push({ color, ring: ring(rect(-half + 2 * scale, half - 2 * scale, y, y + bedWidth)) });
          for (let x = -half + 4 * scale + (r % 2) * (tulipStep / 2); x < half - 3 * scale; x += tulipStep) {
            // Gulden snede: verspreid over het veld en elke keer hetzelfde
            const rank = (tulips.length * 0.618034) % 1;
            tulips.push({ color, rank, point: toLngLat(at(x, y + bedWidth / 2)) });
          }
        }
        return {
          id: field.id, name: field.name, passes, density, scale,
          center: toLngLat(at(0, gap + depth / 2)),
          radius: Math.hypot(half, depth / 2),
          ground: ring(outline), beds, tulips,
        };
      }
    }
  }
  return null; // nergens plek zonder de route te bedekken
}

/**
 * Veldjes voor alle bloeiende velden langs de route; op dezelfde plek alleen de
 * mooiste. `scale` vergroot veld en tulpen als de kaart verder uitgezoomd is.
 */
export function placeBloomFields(fields: BloomFieldInput[], line: NavLine, scale = 1): BloomField[] {
  if (line.coords.length < 2) return [];
  const blooming = fields
    .flatMap((f) => (f.status && DENSITY[f.status] ? [{ ...f, status: f.status }] : []))
    .sort((a, b) => BLOOM_RANK[a.status] - BLOOM_RANK[b.status]);
  const placed: BloomField[] = [];
  for (const f of blooming) {
    const next = placeField(f, DENSITY[f.status]!, line, scale);
    if (next && placed.every((p) => distanceM(p.center, next.center) > DUPLICATE_M * scale)) placed.push(next);
  }
  return placed;
}

/** Hoe duidelijk het veld is vanaf `pos`: 0 = onzichtbaar, 1 = volledig. */
export function bloomStrength(field: BloomField, pos: LngLat, seeFromM: number): number {
  const d = Math.max(0, distanceM(field.center, pos) - field.radius);
  const t = Math.max(0, Math.min(1, (seeFromM - d) / (seeFromM - FULL_AT_M)));
  return t * t * (3 - 2 * t);
}

/**
 * Het eerstvolgende bloeiende veld vóór je langs de route, of null. Komt de
 * route vaker langs een veld, dan telt de eerste keer die nog voor je ligt.
 */
export function nextBloomField(
  fields: BloomField[], along: number, withinM: number, alerted: ReadonlySet<string>,
): { field: BloomField; ahead: number } | null {
  let best: { field: BloomField; ahead: number } | null = null;
  for (const field of fields) {
    if (alerted.has(field.id)) continue;
    const pass = field.passes.find((p) => p > along);
    if (pass === undefined || pass - along > withinM) continue;
    if (!best || pass - along < best.ahead) best = { field, ahead: pass - along };
  }
  return best;
}
