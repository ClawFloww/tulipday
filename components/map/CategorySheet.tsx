"use client";

// Lage sheet met de plekken van het gekozen kaartfilter. Niet-modaal en ongeveer
// een derde van het scherm, zodat de kaart erboven zichtbaar en bedienbaar blijft.

import { useMemo } from "react";
import Image from "next/image";
import { MapPin, WifiOff } from "lucide-react";
import { BLOOM_RANK } from "@/lib/bloomStatus";
import { distanceKm } from "@/lib/geo";
import { useT } from "@/lib/i18n-context";
import { isCurrentlyOpen } from "@/lib/openingHours";
import { isHighlighted, usePartnerListings } from "@/lib/partnerListings";
import { premiumFirst } from "@/lib/partnerPackages";
import { unsplashLoader } from "@/lib/unsplash";
import type { SheetLocation } from "@/components/map/LocationSheet";
import { Badge } from "@/components/ui/Badge";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EmptyState } from "@/components/ui/EmptyState";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import { Skeleton } from "@/components/ui/Skeleton";

type Coords = { lat: number; lng: number };

const FALLBACK_IMAGE = "/images/route-fallback.jpg";

function kmFrom(coords: Coords | null, loc: SheetLocation): number | null {
  if (!coords || loc.latitude == null || loc.longitude == null) return null;
  return distanceKm(coords.lat, coords.lng, loc.latitude, loc.longitude);
}

export function CategorySheet<T extends SheetLocation>({
  open, title, places, userCoords, loading, failed, emptyText, partnersFirst, onRetry, onSelect, onClose,
}: {
  open:       boolean;
  title:      string;
  places:     T[];
  userCoords: Coords | null;
  loading:    boolean;
  failed:     boolean;
  emptyText:  string;
  /** Premium-partners bovenaan (alleen bij horeca) */
  partnersFirst: boolean;
  onRetry:    () => void;
  onSelect:   (place: T) => void;
  onClose:    () => void;
}) {
  const { t, locale } = useT();
  const listings = usePartnerListings();

  // Dichtstbij eerst; zonder positie de mooiste bloei eerst, daarna op naam
  const sorted = useMemo(() => {
    const rank = (p: T) => (p.bloom_status ? BLOOM_RANK[p.bloom_status] : 9);
    const list = places
      .map((place) => ({ place, km: kmFrom(userCoords, place) }))
      .sort((a, b) =>
        (a.km !== null && b.km !== null ? a.km - b.km : 0)
        || rank(a.place) - rank(b.place)
        || a.place.title.localeCompare(b.place.title))
      .map(({ place }) => place);
    return partnersFirst ? premiumFirst(list, (id) => listings.get(id)?.tier) : list;
  }, [places, userCoords, partnersFirst, listings]);

  const distanceLabel = (place: T): string | null => {
    const km = kmFrom(userCoords, place);
    if (km === null) return null;
    return km < 1
      ? t("home.distance_m", { m: Math.max(50, Math.round(km * 20) * 50) })
      : t("home.distance_km", { km: km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 1 : 0 }) });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      modal={false}
      showClose
      size="third"
      title={
        <>
          {title}
          {!loading && !failed && <span className="ml-2 font-mono text-caption text-ink-3">{sorted.length}</span>}
        </>
      }
    >
      {loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : failed ? (
        <EmptyState tone="error" icon={<WifiOff size={28} />} title={t("common.load_error")}
                    actionLabel={t("common.retry")} onAction={onRetry} className="!py-2" />
      ) : sorted.length === 0 ? (
        <EmptyState icon={<MapPin size={28} />} title={emptyText} className="!py-2" />
      ) : (
        <ul className="-mx-5 border-t border-line">
          {sorted.map((place) => {
            const isOpen = place.category === "food" ? isCurrentlyOpen(place.opening_hours) : null;
            const image  = place.image_url ?? FALLBACK_IMAGE;
            return (
              <li key={place.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => onSelect(place)}
                  className="flex w-full items-center gap-2.5 px-5 py-2 text-left active:bg-surface-3
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <span className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-surface-3">
                    <Image src={image} loader={unsplashLoader(image)} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-label text-ink">{place.title}</span>
                    <span className="mt-0.5 block truncate text-caption text-ink-3">
                      {[t(`category.${place.category}`), distanceLabel(place)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="flex flex-shrink-0 flex-col items-end gap-1">
                    {isHighlighted(listings.get(place.id)) && <PartnerBadge />}
                    <BloomBadge status={place.bloom_status} />
                    {isOpen !== null && (
                      <Badge tone={isOpen ? "success" : "danger"}>{t(isOpen ? "map.open_now" : "map.closed_now")}</Badge>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </BottomSheet>
  );
}
