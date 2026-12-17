// Kompas van de telefoon voor de navigatiekaart.
// - iOS-app: CoreLocation via de eigen plugin (valt onder de locatietoestemming).
// - Android (app en browser): deviceorientationabsolute, zonder toestemming.
// - Safari op iPhone: vraagt eenmalig toestemming, en alleen na een tik.
// De richting blijft op het toestel en wordt nergens opgeslagen.

import { hasNativeHeading, watchNativeHeading } from "@/lib/nativeGeolocation";
import { headingFromOrientation, MAX_COMPASS_ERROR_DEG } from "@/lib/navigation/heading";

type PermissionApi = { requestPermission?: () => Promise<"granted" | "denied"> };
// Alleen Safari heeft deze velden
type WebkitOrientation = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };

const permissionApi = (): PermissionApi | null =>
  typeof DeviceOrientationEvent === "undefined" ? null : (DeviceOrientationEvent as PermissionApi);

// Android/Chrome. Safari kent dit event niet
const hasAbsoluteEvent = () => "ondeviceorientationabsolute" in window;

/**
 * Vraagt zo nodig toestemming. Zonder tik geeft Safari "prompt" terug als er nog
 * nooit gevraagd is: toon dan een knop en roep dit daaruit opnieuw aan.
 */
export async function requestCompass(): Promise<"granted" | "denied" | "prompt"> {
  if (hasNativeHeading()) return "granted";
  // Nieuwere Chrome-versies hebben ook requestPermission, maar vragen niets:
  // komt er geen kompas, dan blijft de kaart de rijrichting volgen
  if (hasAbsoluteEvent()) return "granted";
  const api = permissionApi();
  if (!api) return "denied";
  if (!api.requestPermission) return "granted";
  try {
    return await api.requestPermission();
  } catch {
    return "prompt";
  }
}

/**
 * Volgt de richting van de bovenkant van het scherm (0–360); null als het
 * kompas te onnauwkeurig is. Geeft een stopfunctie terug.
 */
export function watchCompass(onHeading: (heading: number | null) => void): () => void {
  const emit = (heading: number, accuracy: number | null) => {
    const usable = Number.isFinite(heading) && (accuracy === null || (accuracy >= 0 && accuracy <= MAX_COMPASS_ERROR_DEG));
    onHeading(usable ? (heading + 360) % 360 : null);
  };

  if (hasNativeHeading()) return watchNativeHeading((h) => emit(h.heading, h.accuracy));

  const listener = (event: Event) => {
    const e = event as WebkitOrientation;
    const screenAngle = window.screen.orientation?.angle ?? 0;
    if (typeof e.webkitCompassHeading === "number") {
      emit(e.webkitCompassHeading + screenAngle, e.webkitCompassAccuracy ?? null);
    } else if (e.absolute && e.alpha !== null && e.beta !== null && e.gamma !== null) {
      const heading = headingFromOrientation(e.alpha, e.beta, e.gamma, screenAngle);
      if (heading !== null) emit(heading, null);
    }
  };
  const type = hasAbsoluteEvent() ? "deviceorientationabsolute" : "deviceorientation";
  window.addEventListener(type, listener);
  return () => window.removeEventListener(type, listener);
}
