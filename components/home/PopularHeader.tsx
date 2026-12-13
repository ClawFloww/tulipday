"use client";

// Sectiekop boven de feed: titel, een pill "Bij [dorp]" en een knop Filters
// die een sheet met filterchips opent.

import { useState } from "react";
import { ChevronDown, MapPin, SlidersHorizontal } from "lucide-react";
import { tap } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { FEED_FILTERS, type FeedFilter } from "@/lib/homeFeed";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";

type Props = {
  title:          string;
  villageLabel:   string;
  onVillageClick: () => void;
  filters:        readonly FeedFilter[];
  onFiltersChange: (f: FeedFilter[]) => void;
  /** Aantal resultaten met de huidige filters, voor de knop in de sheet */
  resultCount:    number;
  /** Wist filters én dorpkeuze; ontbreekt als er niets te wissen is */
  onClear?:       () => void;
};

export function PopularHeader({ title, villageLabel, onVillageClick, filters, onFiltersChange, resultCount, onClear }: Props) {
  const { t } = useT();
  const [open, setOpen] = useState(false);

  function toggle(f: FeedFilter) {
    onFiltersChange(filters.includes(f) ? filters.filter((x) => x !== f) : [...filters, f]);
  }

  return (
    <div className="px-5 mt-7">
      <h2 className="font-display text-title text-ink">{title}</h2>
      <div className="flex items-center justify-between gap-3 mt-3">
        <button
          type="button"
          onClick={() => { tap(); onVillageClick(); }}
          className="flex items-center gap-1.5 h-9 min-w-0 px-3.5 rounded-full bg-primary-subtle text-label font-bold text-primary
                     relative before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']
                     active:scale-[0.96] transition-transform duration-fast
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <MapPin size={15} className="flex-shrink-0" aria-hidden />
          <span className="truncate">{villageLabel}</span>
          <ChevronDown size={15} className="flex-shrink-0" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => { tap(); setOpen(true); }}
          aria-haspopup="dialog"
          className="flex items-center gap-2 min-h-touch -mr-2 px-2 rounded-xl text-body text-ink flex-shrink-0
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <SlidersHorizontal size={20} aria-hidden />
          {t("home.filters")}
          {filters.length > 0 && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 bg-primary text-on-primary text-[11px] font-bold font-mono">
              {filters.length}
            </span>
          )}
        </button>
      </div>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={t("home.filters")} showClose>
        <div className="flex flex-wrap gap-2 pb-5">
          {FEED_FILTERS.map((f) => (
            <Chip key={f} selected={filters.includes(f)} onClick={() => toggle(f)}>
              {t(`home.filter_${f}`)}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2 pb-4">
          <Button variant="secondary" className="flex-1" onClick={onClear} disabled={!onClear}>
            {t("home.filters_clear")}
          </Button>
          <Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>
            {t("home.filters_show", { count: resultCount })}
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}
