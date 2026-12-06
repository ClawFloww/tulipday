"use client";

// Snelheidsbubble linksonder, Google Maps-stijl. Toont huidige snelheid in
// km/u op basis van pos.coords.speed (m/s). GPS levert speed ~0 als de
// gebruiker stilstaat — dan tonen we 0 i.p.v. de bubble verbergen, zodat de
// indicator niet pulserend in/uit ploft bij elk verkeerslicht.

import { useT } from "@/lib/i18n-context";

interface Props {
  speedMps: number | null; // meters per seconde, of null als GPS geen waarde levert
}

export default function SpeedIndicator({ speedMps }: Props) {
  const { t } = useT();
  // GPS geeft null bij geen fix, NaN bij geen snelheidsdata
  const kmh = speedMps !== null && Number.isFinite(speedMps)
    ? Math.max(0, Math.round(speedMps * 3.6))
    : null;

  if (kmh === null) return null;

  return (
    <div className="flex min-w-[64px] flex-col items-center justify-center rounded-2xl border border-line bg-surface-2 px-1 py-2 shadow-lg">
      <span className="font-mono text-title leading-none text-ink">{kmh}</span>
      <span className="text-caption font-bold uppercase tracking-wide mt-0.5 text-ink-3">
{t("navigation.kmh")}</span>
    </div>
  );
}
