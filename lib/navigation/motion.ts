// Beweging van de locatiestip tussen twee GPS-fixes. De stip rijdt door op de
// laatst bekende snelheid en wordt zacht naar de voorspelde plek bijgestuurd.

import type { LngLat } from "./geometry";

const M_PER_DEG   = 111_320;
const CORRECT_TAU = 450;  // ms; na deze tijd is ~63% van de fout weg
const MIN_PACE    = 0.3;  // staat de stip te ver vooruit, dan rijdt hij minstens zo'n deel van de snelheid door
const HOLD_BACK_M = 15;   // grotere fout naar achteren: wel terugschuiven

/** Deel van het verschil dat na `dt` ms weg is, los van de framerate. */
export const smooth = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

/**
 * Nieuwe plek langs de lijn na `dt` ms. `predicted`: waar je nu hoort te zijn;
 * `speed`: m/s waarmee die plek zelf opschuift (0 als er niet meer voorspeld wordt).
 */
export function advanceAlong(prev: number, predicted: number, speed: number, dt: number): number {
  const drive = (speed * dt) / 1000;
  const step = drive + (predicted - prev - drive) * smooth(dt, CORRECT_TAU);
  if (predicted - prev <= -HOLD_BACK_M) return prev + step;
  // Iets te ver vooruit: langzamer rijden in plaats van stilstaan of terugschuiven
  return prev + Math.max(step, drive * MIN_PACE);
}

/** Punt op `meters` afstand in kompasrichting `bearing`. */
export function movePoint([lng, lat]: LngLat, bearing: number, meters: number): LngLat {
  const rad = (bearing * Math.PI) / 180;
  return [
    lng + (Math.sin(rad) * meters) / (M_PER_DEG * Math.cos((lat * Math.PI) / 180)),
    lat + (Math.cos(rad) * meters) / M_PER_DEG,
  ];
}

/** Zelfde als `advanceAlong`, maar vrij over de kaart (naast de route). */
export function advanceFree(prev: LngLat, predicted: LngLat, bearing: number, speed: number, dt: number): LngLat {
  const driven = speed > 0 ? movePoint(prev, bearing, (speed * dt) / 1000) : prev;
  const k = smooth(dt, CORRECT_TAU);
  return [driven[0] + (predicted[0] - driven[0]) * k, driven[1] + (predicted[1] - driven[1]) * k];
}
