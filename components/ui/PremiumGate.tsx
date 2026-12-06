"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import {
  isPremium,
  refreshPremium,
  formatPriceEur,
  CURRENT_SEASON_YEAR,
  CURRENT_SEASON_PRICE,
  EARLY_BIRD_YEAR,
  EARLY_BIRD_PRICE,
  EARLY_BIRD_FROM_MONTH,
  CAN_BUY_PREMIUM,
} from "@/lib/premium";
import { useT } from "@/lib/i18n-context";

interface Props {
  children: React.ReactNode;
}

export function PremiumGate({ children }: Props) {
  const { t, locale } = useT();
  const [premium, setPremium] = useState(true); // default true to avoid flash

  useEffect(() => {
    setPremium(isPremium());
    refreshPremium().then(setPremium);
  }, []);

  if (premium) return <>{children}</>;
  // In de app geen slot met prijs (zie CAN_BUY_PREMIUM): alleen het gratis deel
  if (!CAN_BUY_PREMIUM) return null;

  return (
    <div className="relative">
      <div className="pointer-events-none select-none blur-sm opacity-60">
        {children}
      </div>

      {/* Rode seizoenspas-banner — zelfde stijl als /premium pagina */}
      <div className="absolute inset-0 z-10 flex items-center justify-center px-3">
        <div
          className="w-full max-w-xs rounded-2xl overflow-hidden shadow-lg text-center bg-primary text-on-primary"
        >
          <div className="px-5 pt-5 pb-4">
            <div className="w-11 h-11 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-3">
              <Lock size={20} aria-hidden />
            </div>
            <p className="text-caption font-bold tracking-wider uppercase opacity-90 mb-2">
              {t("premium.gate_eyebrow", { year: CURRENT_SEASON_YEAR })}
            </p>
            <p className="text-display font-display leading-none">
              {formatPriceEur(CURRENT_SEASON_PRICE)}
            </p>
            <p className="text-label font-normal opacity-90 mt-1">{t("premium.gate_period")}</p>
          </div>
          <a
            href={`/${locale}/premium`}
            className="flex w-full min-h-[48px] items-center justify-center bg-on-primary text-tulip-500 text-body font-bold active:scale-[0.99] transition-transform
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            {t("premium.gate_activate")}
          </a>
        </div>
      </div>

      {/* Vroegboekers-notitie onder de card, klein */}
      <p
        className="absolute left-0 right-0 bottom-2 text-center text-caption font-bold z-10 px-4 text-ink-3"
        
      >
        {t("premium.gate_early_bird", {
          price: formatPriceEur(EARLY_BIRD_PRICE),
          month: EARLY_BIRD_FROM_MONTH,
          year:  EARLY_BIRD_YEAR,
        })}
      </p>
    </div>
  );
}
