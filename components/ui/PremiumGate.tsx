"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import {
  isPremium,
  refreshPremium,
  formatPriceEur,
  CURRENT_SEASON_YEAR,
  SEASON_PASS_PRICE,
  DAY_PASS_PRICE,
  CAN_BUY_PREMIUM,
} from "@/lib/premium";
import { useT } from "@/lib/i18n-context";

import type { PassType } from "@/lib/premium";

interface Props {
  children: React.ReactNode;
}

export function PremiumGate({ children }: Props) {
  const { t, locale } = useT();
  const [premium, setPremium] = useState(true); // default true to avoid flash
  // Eerst de dagpas; na een klik de seizoenspas
  const [pass, setPass] = useState<PassType>("day");
  const isDay = pass === "day";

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

      {/* Rode pasbanner — zelfde stijl als /premium pagina. Bovenaan en
          meeschuivend, zodat hij niet pas onder een lange lijst verschijnt */}
      <div className="absolute inset-0 z-10 px-3">
        <div
          className="sticky top-24 mx-auto w-full max-w-xs rounded-2xl overflow-hidden shadow-lg text-center bg-primary text-on-primary"
        >
          <div className="px-5 pt-5 pb-4">
            <div className="w-11 h-11 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-3">
              <Lock size={20} aria-hidden />
            </div>
            <p className="text-caption font-bold tracking-wider uppercase opacity-90 mb-2">
              {isDay
                ? t("premium.day_pass_label")
                : t("premium.gate_eyebrow", { year: CURRENT_SEASON_YEAR })}
            </p>
            <p className="text-display font-display leading-none">
              {formatPriceEur(isDay ? DAY_PASS_PRICE : SEASON_PASS_PRICE)}
            </p>
            <p className="text-label font-normal opacity-90 mt-1">
              {isDay ? t("premium.day_pass_valid") : t("premium.gate_period")}
            </p>
            <button
              type="button"
              onClick={() => setPass(isDay ? "season" : "day")}
              className="mt-3 min-h-touch px-3 text-label font-semibold underline underline-offset-2
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary rounded-lg"
            >
              {isDay
                ? t("premium.gate_show_season", { price: formatPriceEur(SEASON_PASS_PRICE) })
                : t("premium.gate_show_day")}
            </button>
          </div>
          <a
            href={`/${locale}/premium${isDay ? "?pass=day" : ""}`}
            className="flex w-full min-h-[48px] items-center justify-center bg-on-primary text-tulip-500 text-body font-bold active:scale-[0.99] transition-transform
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            {isDay ? t("premium.activate_day_cta") : t("premium.gate_activate")}
          </a>
        </div>
      </div>

    </div>
  );
}
