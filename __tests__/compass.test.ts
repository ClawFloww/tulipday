/** Tests voor lib/compass: wanneer toestemming nodig is en welke koers eruit komt. */

import { afterEach, describe, it, expect, vi } from "vitest";
import { requestCompass, watchCompass } from "@/lib/compass";

const asWindow = window as unknown as Record<string, unknown>;

afterEach(() => {
  vi.unstubAllGlobals();
  delete asWindow.ondeviceorientationabsolute;
});

describe("requestCompass", () => {
  it("Android: geen vraag, ook niet als Chrome requestPermission heeft", async () => {
    asWindow.ondeviceorientationabsolute = null;
    vi.stubGlobal("DeviceOrientationEvent", { requestPermission: async () => "denied" });
    expect(await requestCompass()).toBe("granted");
  });

  it("Safari: zonder tik eerst een knop tonen", async () => {
    vi.stubGlobal("DeviceOrientationEvent", { requestPermission: async () => { throw new Error("NotAllowedError"); } });
    expect(await requestCompass()).toBe("prompt");
  });
});

describe("watchCompass", () => {
  it("geeft de koers van Safari door, en null als die te onnauwkeurig is", () => {
    const got: (number | null)[] = [];
    const stop = watchCompass((h) => got.push(h));
    const send = (heading: number, accuracy: number) =>
      window.dispatchEvent(Object.assign(new Event("deviceorientation"), { webkitCompassHeading: heading, webkitCompassAccuracy: accuracy }));
    send(120, 10);
    send(120, 60);
    send(120, -1);
    stop();
    send(200, 10);
    expect(got).toEqual([120, null, null]);
  });
});
