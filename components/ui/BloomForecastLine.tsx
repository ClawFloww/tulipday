"use client";

// Bloeivoorspelling onder de bloeistatus: "Piek verwacht over ±5 dagen" of
// "Nu op z'n mooist", met de betrouwbaarheid. Alleen in het bloeiseizoen.

import { CalendarClock } from "lucide-react";
import { forecastLabel, type BloomForecast } from "@/lib/bloomForecast";
import { isBloomSeason } from "@/lib/bloomStatus";
import { useT } from "@/lib/i18n-context";
import type { BloomStatus } from "@/lib/types";

export function BloomForecastLine({
  forecast,
  bloomStatus,
  className = "",
}: {
  forecast:    BloomForecast | null | undefined;
  bloomStatus: BloomStatus | null;
  className?:  string;
}) {
  const { t } = useT();
  if (!forecast || !isBloomSeason()) return null;

  const label = forecastLabel(forecast, bloomStatus);
  const text = label.key === "forecast.peak_in" ? t(label.key, { days: label.days }) : t(label.key);
  const uncertain = forecast.confidence === "low";

  return (
    <p className={`flex items-start gap-1.5 text-label ${className}`}>
      <CalendarClock size={14} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden />
      <span>
        <span className="text-ink">{text}</span>
        <span className={uncertain ? "text-warning" : "text-ink-3"}>
          {" · "}{t(uncertain ? "forecast.uncertain" : `forecast.confidence_${forecast.confidence}`)}
        </span>
      </span>
    </p>
  );
}
