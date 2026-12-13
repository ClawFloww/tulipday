"use client";

// Verticale feed van FeaturedCards met skeletons, lege staat, foutstaat en
// "Meer tonen".

import { Flower2, SearchX } from "lucide-react";
import { distanceKm } from "@/lib/geo";
import { useT } from "@/lib/i18n-context";
import { isHighlighted, type PartnerListings } from "@/lib/partnerListings";
import { isInBloom, isNewLocation, villageOf } from "@/lib/homeFeed";
import { villageName } from "@/lib/villages";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { FeaturedCard } from "@/components/home/FeaturedCard";
import type { LocationPartnerStatus } from "@/hooks/useLocationStatuses";
import type { Location } from "@/lib/types";

type Props = {
  items:        Location[];
  /** Totaal aantal resultaten (voor "Meer tonen") */
  total:        number;
  loading:      boolean;
  error:        boolean;
  onRetry:      () => void;
  /** Zoekterm: andere lege staat */
  query?:       string;
  /** Er staan filters of een dorp aan: lege staat biedt "Wis filters" */
  onClearFilters?: () => void;
  canShowMore:  boolean;
  onShowMore:   () => void;
  photos:       Map<string, string[]>;
  statuses:     Map<string, LocationPartnerStatus>;
  listings:     PartnerListings;
  /** GPS-positie van de gebruiker; zonder GPS geen afstand op de kaarten */
  coords:       { lat: number; lng: number } | null;
  onOpen:       (loc: Location) => void;
};

function FeedSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="h-56 w-full !rounded-2xl" />
      <Skeleton className="mt-3 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
    </div>
  );
}

export function HomeFeed({
  items, total, loading, error, onRetry, query, onClearFilters, canShowMore, onShowMore, photos, statuses, listings, coords, onOpen,
}: Props) {
  const { t, locale } = useT();

  const distanceLabel = (loc: Location): string | null => {
    if (!coords || loc.latitude == null || loc.longitude == null) return null;
    const km = distanceKm(coords.lat, coords.lng, loc.latitude, loc.longitude);
    return km < 1
      ? t("home.distance_m", { m: Math.max(50, Math.round(km * 20) * 50) })
      : t("home.distance_km", { km: km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 1 : 0 }) });
  };

  if (error) {
    return (
      <EmptyState tone="error" icon={<Flower2 size={28} />} title={t("common.load_error")}
                  actionLabel={t("common.retry")} onAction={onRetry} className="mx-5 mt-4" />
    );
  }

  if (loading) {
    return (
      <div className="px-5 mt-5 space-y-8">
        <FeedSkeleton />
        <FeedSkeleton />
      </div>
    );
  }

  if (items.length === 0) {
    return query ? (
      <EmptyState icon={<SearchX size={28} />} title={t("home.no_results", { query })}
                  description={t("home.no_results_hint")} className="mx-5 mt-4" />
    ) : (
      <EmptyState icon={<Flower2 size={28} />} title={t("home.feed_empty")} description={t("home.feed_empty_hint")}
                  actionLabel={onClearFilters ? t("home.filters_clear") : undefined} onAction={onClearFilters}
                  className="mx-5 mt-4" />
    );
  }

  return (
    <div className="px-5 mt-5">
      <ul className="space-y-8">
        {items.map((loc, i) => {
          const badge = isInBloom(loc) ? t("home.badge_in_bloom") : isNewLocation(loc) ? t("home.badge_new") : null;
          const village = villageOf(loc);
          return (
            <li key={loc.id}>
              <FeaturedCard
                location={loc}
                photos={photos.get(loc.id) ?? []}
                badge={badge}
                villageLabel={village ? villageName(village) : null}
                distanceLabel={distanceLabel(loc)}
                status={statuses.get(loc.id)}
                isPartner={isHighlighted(listings.get(loc.id))}
                priority={i === 0}
                onClick={() => onOpen(loc)}
              />
            </li>
          );
        })}
      </ul>
      {canShowMore && (
        <Button variant="secondary" fullWidth className="mt-8" onClick={onShowMore}>
          {t("home.show_more", { count: total - items.length })}
        </Button>
      )}
    </div>
  );
}
