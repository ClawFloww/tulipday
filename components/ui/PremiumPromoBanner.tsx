"use client";

// Compacte promo-banner bovenaan de home-pagina voor niet-premium gebruikers.
// Toont de huidige seizoenspas-prijs en linkt naar /premium. Verbergt zichzelf
// automatisch zodra de gebruiker premium heeft geactiveerd.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import {
  isPremium,
  refreshPremium,
  formatPriceEur,
  CURRENT_SEASON_YEAR,
  CURRENT_SEASON_PRICE,
  CAN_BUY_PREMIUM,
} from "@/lib/premium";

interface Props {
  locale: string;
}

export function PremiumPromoBanner({ locale }: Props) {
  const { t } = useT();
  const [premium, setPremium] = useState(true); // default true tijdens hydratie zodat hij niet eerst flitst

  useEffect(() => {
    setPremium(isPremium());
    refreshPremium().then(setPremium);
  }, []);

  if (premium || !CAN_BUY_PREMIUM) return null;

  return (
    <div className="px-5 mb-5">
      <Link
        href={`/${locale}/premium`}
        className="block w-full rounded-2xl overflow-hidden bg-primary shadow-lg active:scale-[0.98] transition-transform
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <div className="flex items-center gap-3 px-4 py-3 text-on-primary">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <Lock size={18} aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-caption font-bold tracking-wider uppercase opacity-90">
              {t("premium.gate_eyebrow", { year: CURRENT_SEASON_YEAR })}
            </p>
            <p className="text-body font-bold leading-tight mt-0.5">
              {formatPriceEur(CURRENT_SEASON_PRICE)} · {t("premium.gate_period")}
            </p>
          </div>
          <ChevronRight size={18} className="flex-shrink-0" aria-hidden />
        </div>
      </Link>
    </div>
  );
}
