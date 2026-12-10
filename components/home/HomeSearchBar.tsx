"use client";

// Zoekbalk met rechts een pill om een kerndorp te kiezen. De keuze filtert de
// feed eronder; "Mijn locatie" kiest het dorp dat het dichtst bij je is.

import { Check, ChevronDown, LocateFixed, MapPin, Search, X } from "lucide-react";
import { tap } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { VILLAGES, villageName, type VillageId } from "@/lib/villages";
import { BottomSheet } from "@/components/ui/BottomSheet";

type Props = {
  query:          string;
  onQueryChange:  (q: string) => void;
  /** null = alle dorpen */
  village:        VillageId | null;
  onVillageChange: (v: VillageId | null) => void;
  /** Dorp via je huidige locatie kiezen */
  onUseMyLocation: () => void;
  /** Het gekozen dorp komt van GPS */
  fromGPS:        boolean;
  /** Dorpkeuze-sheet (ook te openen vanaf de pill boven de feed) */
  sheetOpen:      boolean;
  onSheetOpenChange: (open: boolean) => void;
};

const OPTION_CLASS =
  "w-full flex items-center gap-3 min-h-touch px-3 py-3 rounded-xl text-left text-body text-ink " +
  "hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function HomeSearchBar({
  query, onQueryChange, village, onVillageChange, onUseMyLocation, fromGPS, sheetOpen: open, onSheetOpenChange: setOpen,
}: Props) {
  const { t } = useT();
  const label = village ? villageName(village) : t("home.all_villages");

  function choose(v: VillageId | null) {
    tap();
    onVillageChange(v);
    setOpen(false);
  }

  return (
    <div className="px-5 mt-4">
      <div className="flex items-center gap-2 h-14 pl-4 pr-1.5 rounded-full bg-surface-3 border border-transparent
                      focus-within:border-primary transition-colors duration-fast">
        <Search size={20} className="text-ink-3 flex-shrink-0" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={t("home.search_short")}
          aria-label={t("home.search_short")}
          enterKeyHint="search"
          className="flex-1 min-w-0 h-full bg-transparent text-body text-ink placeholder:text-ink-3 focus:outline-none
                     [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" onClick={() => onQueryChange("")} aria-label={t("common.close")}
                  className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-full text-ink-3
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X size={16} aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={() => { tap(); setOpen(true); }}
          aria-haspopup="dialog"
          aria-label={t("home.choose_village_label", { village: label })}
          className="flex items-center gap-1 h-11 max-w-[50%] pl-3.5 pr-2.5 rounded-full flex-shrink-0
                     bg-surface border-2 border-primary text-label font-bold text-primary
                     active:scale-[0.96] transition-transform duration-fast
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span className="truncate">{label}</span>
          <ChevronDown size={16} className="flex-shrink-0" aria-hidden />
        </button>
      </div>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={t("home.choose_village")} showClose>
        <ul className="pb-4 space-y-1">
          <li>
            <button type="button" className={OPTION_CLASS} onClick={() => { tap(); onUseMyLocation(); setOpen(false); }}>
              <LocateFixed size={20} className="text-primary flex-shrink-0" aria-hidden />
              <span className="flex-1">{t("home.my_location")}</span>
              {fromGPS && <Check size={18} className="text-primary" aria-hidden />}
            </button>
          </li>
          <li>
            <button type="button" className={OPTION_CLASS} onClick={() => choose(null)} aria-pressed={village === null}>
              <MapPin size={20} className="text-ink-3 flex-shrink-0" aria-hidden />
              <span className="flex-1">{t("home.all_villages")}</span>
              {village === null && <Check size={18} className="text-primary" aria-hidden />}
            </button>
          </li>
          {VILLAGES.map((v) => (
            <li key={v.id}>
              <button type="button" className={OPTION_CLASS} onClick={() => choose(v.id)} aria-pressed={village === v.id}>
                <MapPin size={20} className="text-ink-3 flex-shrink-0" aria-hidden />
                <span className={`flex-1 ${village === v.id ? "font-bold text-primary" : ""}`}>{v.name}</span>
                {village === v.id && !fromGPS && <Check size={18} className="text-primary" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </div>
  );
}
