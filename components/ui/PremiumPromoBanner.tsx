"use client";

// Compacte promo-banner bovenaan de home-pagina voor niet-premium gebruikers.
// Toont de seizoenspas en de dagpas; beide linken naar /premium (de dagpas met
// ?pass=day, zodat die al gekozen is). Buiten het seizoen staat de dagpas er
// uitgegrijsd bij, met de uitleg dat hij alleen in het bloeiseizoen te koop is.
// Verbergt zichzelf automatisch zodra de gebruiker premium heeft.

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Lock } from "lucide-react";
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

const ROW =
  "flex items-center gap-3 px-4 py-3 text-on-primary active:opacity-80 transition-opacity " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-primary";

export function PremiumPromoBanner({ locale }: Props) {
  const { t } = useT();
  const [premium, setPremium] = useState(true); // default true tijdens hydratie zodat hij niet eerst flitst
  const [season, setSeason]   = useState<Season | null>(null);

  useEffect(() => {
    setPremium(isPremium());
    refreshPremium().then(setPremium);
    fetchActiveSeason(supabase).then(setSeason);
  }, []);

  if (premium || !CAN_BUY_PREMIUM) return null;

  // De dagpas is alleen te koop binnen het seizoen (de server controleert het ook);
  // erbuiten tonen we hem uitgegrijsd
  const dayPassAvailable = !!season && isWithinSeason(season);

  return (
    <div className="px-5 mb-5">
      <div className="rounded-2xl overflow-hidden bg-primary shadow-lg">
        <Link href={`/${locale}/premium`} className={ROW}>
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <Lock size={18} aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-caption font-bold tracking-wider uppercase opacity-90">
              {t("premium.gate_eyebrow", { year: season?.year ?? CURRENT_SEASON_YEAR })}
            </p>
            <p className="text-body font-bold leading-tight mt-0.5">
              {formatPriceEur(SEASON_PASS_PRICE)} · {t("premium.gate_period")}
            </p>
          </div>
          <ChevronRight size={18} className="flex-shrink-0" aria-hidden />
        </Link>

        <Link
          href={`/${locale}/premium?pass=day`}
          className={`${ROW} border-t border-white/20`}
        >
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <CalendarDays size={18} aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-body font-bold leading-tight">
              {t("premium.day_pass_label")} · {formatPriceEur(DAY_PASS_PRICE)}
            </p>
            <p className="text-caption opacity-90 mt-0.5">
              {t(dayPassAvailable ? "premium.day_pass_valid" : "premium.day_pass_off_season")}
            </p>
          </div>
          <ChevronRight size={18} className="flex-shrink-0" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
