"use client";

// Eerste keuze bij het openen van /navigate: starten vanaf de huidige locatie
// (GPS) of een ander punt op de kaart aanwijzen. Modale sheet, zodat de keuze
// bewust gemaakt wordt voordat de route wordt opgebouwd.

import { Locate, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { tap } from "@/lib/haptics";
import { BottomSheet } from "@/components/ui/BottomSheet";

interface Props {
  routeName: string;
  onUseCurrentLocation: () => void;
  onPickOnMap:          () => void;
  onCancel:             () => void;
}

const OPTION =
  "flex items-center gap-3 w-full min-h-[72px] px-4 py-3 rounded-2xl text-left tap-scale " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-2";

export default function StartChoiceModal({
  routeName, onUseCurrentLocation, onPickOnMap, onCancel,
}: Props) {
  const { t } = useT();

  return (
    <BottomSheet open onClose={onCancel} title={<span className="block truncate">{routeName}</span>} showClose>
      <div className="pb-1">
        <p className="text-caption font-bold tracking-wider uppercase text-primary mb-1">
          {t("navigation.start_choice_eyebrow")}
        </p>
        <p className="text-body text-ink-2 mb-5">{t("navigation.start_choice_prompt")}</p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => { tap(); onUseCurrentLocation(); }}
            className={`${OPTION} bg-primary text-on-primary shadow-md`}
          >
            <span className="relative w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0">
              {/* Lichte laag: CSS-var-kleuren ondersteunen geen /opacity */}
              <span aria-hidden className="absolute inset-0 rounded-xl bg-on-primary opacity-[0.2]" />
              <Locate size={20} className="relative" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-headline">{t("navigation.start_use_current")}</span>
              <span className="block text-label font-medium opacity-90 mt-0.5">{t("navigation.start_use_current_hint")}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => { tap(); onPickOnMap(); }}
            className={`${OPTION} bg-surface-3 text-ink`}
          >
            <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-primary bg-surface-2">
              <MapPin size={20} aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-headline">{t("navigation.start_pick_on_map")}</span>
              <span className="block text-label font-medium text-ink-2 mt-0.5">{t("navigation.start_pick_on_map_hint")}</span>
            </span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
