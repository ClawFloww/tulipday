"use client";

// Compacte promo-banner bovenaan de home-pagina voor niet-premium gebruikers.
// Eén knop "Dagpas"; tikken klapt hem uit tot de keuze tussen dagpas en
// seizoenspas, die elk naar /premium linken (de dagpas met ?pass=day, zodat die
// al gekozen is). Buiten het seizoen staat bij de dagpas dat hij alleen in het
// bloeiseizoen te koop is. Verbergt zichzelf zodra de gebruiker premium heeft.

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronDown, ChevronRight, Flower2 } from "lucide-react";
import { tap } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { supabase } from "@/lib/supabase";
import {
  isPremium,
  refreshPremium,
  formatPriceEur,
  CURRENT_SEASON_YEAR,
  DAY_PASS_PRICE,
  SEASON_PASS_PRICE,
  CAN_BUY_PREMIUM,
} from "@/lib/premium";
import { fetchActiveSeason, isWithinSeason, type Season } from "@/lib/season";

interface Props {
  locale: string;
}

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-primary";
const OPTION =
  `flex items-center gap-3 rounded-xl bg-white/15 px-3 py-2.5 min-h-touch active:opacity-80 transition-opacity ${FOCUS}`;

export function PremiumPromoBanner({ locale }: Props) {
  const { t } = useT();
  const panelId = useId();
  const [premium, setPremium] = useState(true); // default true tijdens hydratie zodat hij niet eerst flitst
  const [season, setSeason]   = useState<Season | null>(null);
  const [open, setOpen]       = useState(false);

  useEffect(() => {
    setPremium(isPremium());
    refreshPremium().then(setPremium);
    fetchActiveSeason(supabase).then(setSeason);
  }, []);

  if (premium || !CAN_BUY_PREMIUM) return null;

  // De dagpas is alleen te koop binnen het seizoen (de server controleert het ook)
  const dayPassAvailable = !!season && isWithinSeason(season);
  const year = season?.year ?? CURRENT_SEASON_YEAR;

  return (
    <div className="px-5 mb-5">
      <div className="rounded-2xl overflow-hidden bg-primary shadow-lg text-on-primary">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => { tap(); setOpen((o) => !o); }}
          className={`flex w-full items-center gap-3 px-4 py-3 text-left ${FOCUS}`}
        >
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <CalendarDays size={18} aria-hidden />
          </div>
          <p className="flex-1 min-w-0 text-body font-bold leading-tight">
            {t("premium.day_pass_label")} · {formatPriceEur(DAY_PASS_PRICE)}
          </p>
          <ChevronDown
            size={18}
            className={`flex-shrink-0 transition-transform duration-base ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="space-y-2 px-4 pb-4">
                <Link href={`/${locale}/premium?pass=day`} className={OPTION}>
                  <CalendarDays size={18} className="flex-shrink-0" aria-hidden />
                  <span className="flex-1 min-w-0">
                    <span className="block text-body font-bold leading-tight">
                      {t("premium.day_pass_label")} · {formatPriceEur(DAY_PASS_PRICE)}
                    </span>
                    <span className="block text-caption opacity-90 mt-0.5">
                      {t(dayPassAvailable ? "premium.day_pass_valid" : "premium.day_pass_off_season")}
                    </span>
                  </span>
                  <ChevronRight size={16} className="flex-shrink-0" aria-hidden />
                </Link>
                <Link href={`/${locale}/premium`} className={OPTION}>
                  <Flower2 size={18} className="flex-shrink-0" aria-hidden />
                  <span className="flex-1 min-w-0">
                    <span className="block text-body font-bold leading-tight">
                      {t("premium.gate_eyebrow", { year })} · {formatPriceEur(SEASON_PASS_PRICE)}
                    </span>
                    <span className="block text-caption opacity-90 mt-0.5">{t("premium.valid_until")}</span>
                  </span>
                  <ChevronRight size={16} className="flex-shrink-0" aria-hidden />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
