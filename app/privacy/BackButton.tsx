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
      style={{
        position: "absolute",
        top: "calc(env(safe-area-inset-top) + 8px)",
        left: 12,
        width: 44,
        height: 44,
        borderRadius: 22,
        border: "none",
        background: "rgba(255,255,255,0.2)",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      <ArrowLeft size={22} aria-hidden />
    </button>
  );
}
