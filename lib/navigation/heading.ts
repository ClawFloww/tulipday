// Welke kant boven ligt op de navigatiekaart: het kompas van de telefoon, of de
// rijrichting. Alleen rekenwerk; het uitlezen van het kompas staat in lib/compass.ts.

import type { TravelMode } from "./osrm";

/** Kompas onzekerder dan dit (graden): niet gebruiken. */
export const MAX_COMPASS_ERROR_DEG = 40;
// Op de fiets: onder de eerste snelheid (m/s) het kompas, boven de tweede de
// rijrichting. Ertussen blijft het zoals het was, zodat de kaart niet heen en weer gaat
const BIKE_COMPASS_BELOW = 1.2;
const BIKE_COURSE_ABOVE  = 2.2;

/**
 * Volgt de kaart nu het kompas? Lopend altijd; op de fiets alleen (bijna)
 * stilstaand; in de auto nooit (metaal verstoort het kompas).
 * `current`: wat het nu is.
 */
export function followsCompass(mode: TravelMode, speed: number, current: boolean): boolean {
  if (mode === "walk") return true;
  if (mode === "car") return false;
  if (speed < BIKE_COMPASS_BELOW) return true;
  if (speed > BIKE_COURSE_ABOVE) return false;
  return current;
}

/**
 * Tijdconstante (ms) voor het volgen van het kompas: een echte draai snel, een
 * trilling van een paar graden rustig.
 */
export function compassTau(diffDeg: number): number {
  const t = Math.min(1, Math.max(0, (Math.abs(diffDeg) - 3) / 17)); // 3° → 0, 20° → 1
  return 280 - 200 * t;
}

/**
 * Kompaskoers (0–360) van de bovenkant van het scherm uit de hoeken van een
 * deviceorientation-event. Loodrecht op de rechterkant van het scherm, zodat het
 * klopt of je de telefoon nu plat, schuin of rechtop houdt.
 * `screenAngle`: screen.orientation.angle. Null als de richting niet te bepalen is.
 */
export function headingFromOrientation(alpha: number, beta: number, gamma: number, screenAngle: number): number | null {
  const rad = Math.PI / 180;
  const [sa, ca] = [Math.sin(alpha * rad), Math.cos(alpha * rad)];
  const [sb, cb] = [Math.sin(beta * rad), Math.cos(beta * rad)];
  const [sg, cg] = [Math.sin(gamma * rad), Math.cos(gamma * rad)];
  // Rechter- en bovenkant van het toestel, in oost/noord (W3C-rotatiematrix)
  const right = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg];
  const top   = [-sa * cb, ca * cb];
  const turn = ((Math.round(screenAngle / 90) % 4) + 4) % 4;
  const [e, n] = turn === 0 ? right
    : turn === 1 ? [-top[0], -top[1]]
    : turn === 2 ? [-right[0], -right[1]]
    : top;
  if (Math.hypot(e, n) < 0.1) return null; // die kant wijst recht omhoog of omlaag
  // Rechts een kwartslag linksom = boven: (oost, noord) → (−noord, oost)
  return (Math.atan2(-n, e) / rad + 360) % 360;
}
