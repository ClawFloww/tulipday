"use client";

import { useRef } from "react";
import Image from "next/image";
import { Location } from "@/lib/types";
import { BloomBadge } from "./BloomBadge";
import { LocationStatusBadge } from "./LocationStatusBadge";
import { PhotoCredit } from "./PhotoCredit";
import { MapPin, Star } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { usePartnerImpression } from "@/lib/tracking/partnerEvents";
import { unsplashLoader } from "@/lib/unsplash";
import type { LocationPartnerStatus } from "@/hooks/useLocationStatuses";

interface LocationCardProps {
  location: Location;
  onClick?: () => void;
  /** Recente partner-status (< 24u oud); wordt als badge naast de cover getoond. */
  status?: LocationPartnerStatus;
}

export function LocationCard({ location, onClick, status }: LocationCardProps) {
  const { t } = useT();
  const cardRef = useRef<HTMLButtonElement>(null);
  usePartnerImpression(cardRef, location.id, "list");
  const fallback = "/images/route-fallback.jpg";
  // "Leeweg, Noordwijkerhout · veld 3": het veldnummer op een eigen regel, zodat
  // het bij lange straatnamen niet wegvalt achter de afkapping.
  const [titleMain, titleSub] = location.title.split(" · ");

  return (
    <button
      ref={cardRef}
      onClick={onClick}
      className="flex flex-col flex-shrink-0 w-48 rounded-2xl overflow-hidden bg-surface-2 shadow-card
                 border border-[var(--color-border)] text-left
                 hover:shadow-card-hover hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
    >
      <div className="relative h-[200px] w-full flex-shrink-0 overflow-hidden">
        <Image src={location.image_url ?? fallback} loader={unsplashLoader(location.image_url ?? fallback)} alt={location.title} fill className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        {location.bloom_status && (
          <div className="absolute bottom-2 left-2">
            <BloomBadge status={location.bloom_status} />
          </div>
        )}
        {status && (
          <div className="absolute bottom-2 right-2">
            <LocationStatusBadge status={status} />
          </div>
        )}
      </div>

      <div className="px-3 pt-2.5 pb-3 space-y-1">
        <p className="text-caption font-bold uppercase tracking-wide text-primary"
           >
          {t(`category.${location.category}`)}
        </p>
        <h3 className="text-body font-bold leading-tight text-ink">
          <span className="block line-clamp-2 min-h-10">{titleMain}</span>
          {titleSub && <span className="block pt-0.5 text-caption font-bold text-ink-2">{titleSub}</span>}
        </h3>

        {location.address && (
          <p className="flex items-center gap-1 text-caption truncate text-ink-3"
             >
            <MapPin size={10} className="flex-shrink-0" />
            <span className="truncate">{location.address}</span>
          </p>
        )}

        {location.image_url && location.image_credit_name && location.image_credit_url && (
          <PhotoCredit name={location.image_credit_name} url={location.image_credit_url} linked={false} />
        )}

        <div className="flex items-center gap-0.5 pt-0.5 h-3" aria-hidden={location.photo_score == null}>
          {location.photo_score != null && Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              size={10}
              style={{
                color: i < location.photo_score! ? "var(--color-warning)" : "var(--color-surface-3)",
                fill:  i < location.photo_score! ? "var(--color-warning)" : "var(--color-surface-3)",
              }}
            />
          ))}
        </div>
      </div>
    </button>
  );
}
