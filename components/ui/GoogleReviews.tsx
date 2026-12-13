"use client";

// Google-score, aantal reviews en een paar reviewteksten voor attracties en
// horeca. Live via /api/reviews; Google eist de vermelding "Google Maps", de
// naam (met link en foto) van de schrijver en een link naar de plek.

import { useEffect, useState } from "react";
import Image from "next/image";
import { ExternalLink, Star } from "lucide-react";
import { fetchGoogleReviews, REVIEW_CATEGORIES, type GoogleReviews as Reviews } from "@/lib/googleReviews";
import { useT } from "@/lib/i18n-context";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Category } from "@/lib/types";

function Stars({ rating, size }: { rating: number; size: number }) {
  return (
    <span className="flex items-center gap-0.5 text-warning" aria-hidden>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={size} className={i < Math.round(rating) ? "fill-current" : "opacity-[0.35]"} />
      ))}
    </span>
  );
}

export function GoogleReviews({ locationId, category }: { locationId: string; category: Category }) {
  const { t, locale } = useT();
  const enabled = REVIEW_CATEGORIES.includes(category);
  const [data, setData] = useState<Reviews | null>(null);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setLoading(true);
    fetchGoogleReviews(locationId, locale).then((r) => {
      if (!alive) return;
      setData(r);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [enabled, locationId, locale]);

  if (!enabled) return null;
  if (loading) return <Skeleton className="h-28" />;
  if (!data) return null;

  const score = data.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const count = data.count.toLocaleString(locale);

  return (
    <section className="bg-surface-2 rounded-2xl border border-line p-4" aria-label={t("reviews.title")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-headline text-ink">{t("reviews.title")}</h2>
        <span className="text-caption text-ink-3">{t("reviews.source")}</span>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="font-mono text-title font-bold text-ink">{score}</span>
        <Stars rating={data.rating} size={16} />
        <span className="text-label text-ink-2">{t("reviews.count", { count })}</span>
      </div>
      <span className="sr-only">{t("reviews.score_label", { score, count })}</span>

      {data.reviews.length > 0 && (
        <ul className="mt-4 space-y-4">
          {data.reviews.map((r, i) => (
            <li key={i} className="border-t border-line pt-4">
              <div className="flex items-center gap-2">
                {r.authorPhoto && (
                  <Image src={r.authorPhoto} alt="" width={28} height={28} className="rounded-full" />
                )}
                <div className="min-w-0">
                  {r.authorUrl ? (
                    <a href={r.authorUrl} target="_blank" rel="noopener noreferrer"
                       className="block truncate text-label font-bold text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                      {r.author}
                    </a>
                  ) : (
                    <p className="truncate text-label font-bold text-ink">{r.author}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <Stars rating={r.rating} size={12} />
                    <span className="text-caption text-ink-3">{r.when}</span>
                  </div>
                </div>
              </div>
              <p className="mt-2 text-label font-normal leading-relaxed text-ink-2 line-clamp-4">{r.text}</p>
            </li>
          ))}
        </ul>
      )}

      <a
        href={data.mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex min-h-touch items-center justify-center gap-2 rounded-xl border border-line-strong text-label font-bold text-primary
                   hover:bg-primary-subtle transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {t("reviews.all_on_google")} <ExternalLink size={14} aria-hidden />
      </a>
    </section>
  );
}
