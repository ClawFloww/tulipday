"use client";

import { ArrowLeft } from "lucide-react";

// De privacypagina valt buiten de locale-layout (geen navigatiebalk). In de
// app is er geen browserknop en geen veeggebaar, dus zonder deze knop zit je vast.
export function BackButton() {
  return (
    <button
      type="button"
      aria-label="Back · Terug"
      onClick={() => {
        if (window.history.length > 1) window.history.back();
        else window.location.href = "/";
      }}
      className="absolute left-3 top-[calc(env(safe-area-inset-top)+8px)] flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-on-primary
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
    >
      <ArrowLeft size={22} aria-hidden />
    </button>
  );
}
