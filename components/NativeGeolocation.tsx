"use client";

import { installNativeGeolocation } from "@/lib/nativeGeolocation";

// Al bij het laden van de module, dus vóór de effects van pagina's die
// navigator.geolocation gebruiken (zie lib/nativeGeolocation.ts)
installNativeGeolocation();

export function NativeGeolocation() {
  return null;
}
