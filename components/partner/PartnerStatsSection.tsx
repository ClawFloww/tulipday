"use client";

// "Resultaten" in het partnerportaal: anonieme tellingen uit partner_events
// (via de Supabase-functie partner_stats). Bovenaan vier totalen voor de
// gekozen periode, daaronder een tabel per dag (nieuwste eerst).

import { useCallback, useEffect, useState } from "react";
import { Eye, MousePointerClick, Navigation, Route, Sprout, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { getPartnerStats } from "@/lib/partner/queries";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { PartnerStatsDay } from "@/lib/partner/types";

type Period = "7d" | "30d" | "season";
const PERIODS: Period[] = ["7d", "30d", "season"];

type Metric = Exclude<keyof PartnerStatsDay, "day">;
const METRICS: Array<{ key: Metric; label: string; icon: LucideIcon }> = [
  { key: "card_views",     label: "views",    icon: Eye },
  { key: "cta_clicks",     label: "taps",     icon: MousePointerClick },
  { key: "routes_started", label: "routes",   icon: Navigation },
  { key: "shown_on_route", label: "on_route", icon: Route },
];

/** Vandaag als YYYY-MM-DD in Nederlandse tijd (zelfde dagen als partner_stats). */
function todayNL(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Begin en eind van de periode; "seizoen" = 1 februari t/m 31 mei (het laatste seizoen). */
function periodRange(period: Period): { from: string; to: string } {
  const today = todayNL();
  if (period === "7d")  return { from: addDays(today, -6),  to: today };
  if (period === "30d") return { from: addDays(today, -29), to: today };
  const [y, m] = today.split("-").map(Number);
  const year = m >= 2 ? y : y - 1;
  const end  = `${year}-05-31`;
  return { from: `${year}-02-01`, to: today < end ? today : end };
}

export function PartnerStatsSection({ partnerId }: { partnerId: string }) {
  const { t, locale } = useT();
  const [period,  setPeriod]  = useState<Period>("7d");
  const [rows,    setRows]    = useState<PartnerStatsDay[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed,  setFailed]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const { from, to } = periodRange(period);
    const data = await getPartnerStats(partnerId, from, to);
    setRows(data);
    setFailed(data === null);
    setLoading(false);
  }, [partnerId, period]);

  useEffect(() => { load(); }, [load]);

  const totals = METRICS.map((m) => ({
    ...m,
    value: (rows ?? []).reduce((sum, r) => sum + r[m.key], 0),
  }));
  const days = [...(rows ?? [])].reverse();
  const formatDay = (day: string) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section className="mt-10" aria-labelledby="partner-stats-title">
      <h2 id="partner-stats-title" className="text-headline text-ink">{t("partner_portal.stats.title")}</h2>
      <p className="text-label font-normal text-ink-3 mt-1">{t("partner_portal.stats.intro")}</p>

      <div className="flex gap-2 mt-4">
        {PERIODS.map((p) => (
          <Chip key={p} selected={p === period} onClick={() => setPeriod(p)}>
            {t(`partner_portal.stats.period_${p}`)}
          </Chip>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 mt-4">
          {METRICS.map((m) => <Skeleton key={m.key} className="h-20 rounded-2xl" />)}
        </div>
      ) : failed ? (
        <EmptyState
          tone="error"
          icon={<Route size={28} />}
          title={t("partner_portal.stats.load_error")}
          actionLabel={t("common.retry")}
          onAction={load}
          className="mt-4"
        />
      ) : days.length === 0 ? (
        <EmptyState
          icon={<Sprout size={28} />}
          title={t("partner_portal.stats.empty_title")}
          description={t("partner_portal.stats.empty")}
          className="mt-4"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 mt-4">
            {totals.map(({ key, label, icon: Icon, value }) => (
              <Card key={key} padding="sm">
                <p className="flex items-center gap-1.5 text-caption text-ink-2">
                  <Icon size={14} className="flex-shrink-0" aria-hidden />
                  {t(`partner_portal.stats.${label}`)}
                </p>
                <p className="font-mono text-title text-ink mt-1">{value.toLocaleString(locale)}</p>
              </Card>
            ))}
          </div>

          <Card padding="none" className="mt-4">
            <table className="w-full text-caption">
              <caption className="sr-only">{t("partner_portal.stats.per_day")}</caption>
              <thead>
                <tr className="border-b border-line text-ink-3">
                  <th scope="col" className="text-left font-semibold px-3 py-2">{t("partner_portal.stats.day")}</th>
                  {METRICS.map(({ key, label, icon: Icon }) => (
                    <th key={key} scope="col" className="px-2 py-2 w-12">
                      <span className="flex justify-end" title={t(`partner_portal.stats.${label}`)}>
                        <Icon size={15} aria-hidden />
                        <span className="sr-only">{t(`partner_portal.stats.${label}`)}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((r) => (
                  <tr key={r.day} className="border-b border-line last:border-b-0">
                    <th scope="row" className="text-left font-normal text-ink-2 px-3 py-2 whitespace-nowrap">{formatDay(r.day)}</th>
                    {METRICS.map(({ key }) => (
                      <td key={key} className="text-right font-mono text-ink px-2 py-2">{r[key].toLocaleString(locale)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </section>
  );
}
