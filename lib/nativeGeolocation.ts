import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

// In de iOS-app vraagt WebKit bij navigator.geolocation zelf nog een keer om
// toestemming, met "localhost" als afzender, na de vraag van iOS. Daarom zet
// installNativeGeolocation() navigator.geolocation daar om naar de eigen
// plugin ios/App/App/NativeLocationPlugin.swift (CoreLocation). De rest van de
// app blijft gewoon navigator.geolocation gebruiken. Web en Android: ongewijzigd.

type NativePosition = {
  latitude:         number;
  longitude:        number;
  accuracy:         number;
  altitude:         number | null;
  altitudeAccuracy: number | null;
  heading:          number | null;
  speed:            number | null;
  timestamp:        number;
};

/** Richting van de bovenkant van het scherm; accuracy in graden, negatief = ongeldig. */
type NativeHeading = { heading: number; accuracy: number };

type NativeLocationPlugin = {
  startUpdates(): Promise<void>;
  stopUpdates(): Promise<void>;
  getCurrentPosition(): Promise<NativePosition>;
  setActivity(options: { mode: string | null }): Promise<void>;
  startHeading(): Promise<void>;
  stopHeading(): Promise<void>;
  addListener(event: "heading", fn: (h: NativeHeading) => void): Promise<PluginListenerHandle>;
  addListener(event: "position", fn: (p: NativePosition) => void): Promise<PluginListenerHandle>;
  addListener(event: "error", fn: (e: { code: number; message: string }) => void): Promise<PluginListenerHandle>;
};

const NativeLocation = registerPlugin<NativeLocationPlugin>("NativeLocation");

function toPosition(p: NativePosition): GeolocationPosition {
  const coords = {
    latitude:         p.latitude,
    longitude:        p.longitude,
    accuracy:         p.accuracy,
    altitude:         p.altitude,
    altitudeAccuracy: p.altitudeAccuracy,
    heading:          p.heading,
    speed:            p.speed,
  };
  return {
    coords:    { ...coords, toJSON: () => coords },
    timestamp: p.timestamp,
    toJSON:    () => ({ coords, timestamp: p.timestamp }),
  };
}

function toError(code: 1 | 2 | 3, message: string): GeolocationPositionError {
  return { code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
}

type Watcher = { ok: PositionCallback; err?: PositionErrorCallback | null };
const watchers = new Map<number, Watcher>();
let nextId = 1;
let last: GeolocationPosition | null = null;
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  void NativeLocation.addListener("position", (p) => {
    last = toPosition(p);
    watchers.forEach((w) => w.ok(last!));
  });
  void NativeLocation.addListener("error", (e) => {
    const error = toError(e.code === 1 ? 1 : 2, e.message);
    watchers.forEach((w) => w.err?.(error));
  });
}

function watchPosition(ok: PositionCallback, err?: PositionErrorCallback | null): number {
  const id = nextId++;
  watchers.set(id, { ok, err });
  listen();
  if (watchers.size === 1) {
    NativeLocation.startUpdates().catch(() => err?.(toError(2, "start failed")));
  }
  return id;
}

function clearWatch(id: number) {
  if (!watchers.delete(id) || watchers.size > 0) return;
  void NativeLocation.stopUpdates();
}

function getCurrentPosition(ok: PositionCallback, err?: PositionErrorCallback | null, options?: PositionOptions) {
  const maxAge = options?.maximumAge ?? 0;
  if (last && Date.now() - last.timestamp <= maxAge) {
    const cached = last;
    setTimeout(() => ok(cached), 0);
    return;
  }
  let done = false;
  const timeout = options?.timeout;
  const timer = timeout !== undefined && Number.isFinite(timeout)
    ? setTimeout(() => { done = true; err?.(toError(3, "timeout")); }, timeout)
    : null;
  NativeLocation.getCurrentPosition()
    .then((p) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      last = toPosition(p);
      ok(last);
    })
    .catch((e: { code?: string; message?: string }) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      err?.(toError(e.code === "DENIED" ? 1 : 2, e.message ?? "unavailable"));
    });
}

/**
 * Vertelt CoreLocation in de iOS-app met welk vervoer er genavigeerd wordt
 * (null = navigatie voorbij); elders niets.
 */
export function setNavigationActivity(mode: "car" | "bike" | "walk" | null) {
  if (Capacitor.getPlatform() !== "ios" || !Capacitor.isPluginAvailable("NativeLocation")) return;
  NativeLocation.setActivity({ mode }).catch(() => undefined);
}

/** Heeft de app een eigen kompas (iOS-app)? Elders leest lib/compass.ts de browser uit. */
export function hasNativeHeading(): boolean {
  return Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("NativeLocation");
}

/** Volgt het kompas van CoreLocation; geeft een stopfunctie terug. */
export function watchNativeHeading(onHeading: (h: NativeHeading) => void): () => void {
  const handle = NativeLocation.addListener("heading", onHeading);
  NativeLocation.startHeading().catch(() => undefined);
  return () => {
    void handle.then((h) => h.remove());
    NativeLocation.stopHeading().catch(() => undefined);
  };
}

/** Zet navigator.geolocation in de iOS-app om naar CoreLocation; elders niets. */
export function installNativeGeolocation() {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  if (Capacitor.getPlatform() !== "ios" || !Capacitor.isPluginAvailable("NativeLocation")) return;
  const geo = navigator.geolocation;
  geo.watchPosition = watchPosition;
  geo.getCurrentPosition = getCurrentPosition;
  geo.clearWatch = clearWatch;
}
