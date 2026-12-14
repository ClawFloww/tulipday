"use client";

// Grote feedkaart: fotocollage (1 grote foto links, 2 kleinere rechts),
// ronde badge linksboven en de titel onder de foto's.

import { useRef } from "react";
import Image from "next/image";
import { Flower2 } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { usePartnerImpression } from "@/lib/tracking/partnerEvents";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { LocationStatusBadge } from "@/components/ui/LocationStatusBadge";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import { PhotoCredit } from "@/components/ui/PhotoCredit";
import type { LocationPartnerStatus } from "@/hooks/useLocationStatuses";
import type { Location } from "@/lib/types";
import { unsplashLoader } from "@/lib/unsplash";

type Props = {
  location:   Location;
  /** Goedgekeurde gebruikersfoto's (max. 2), naast de hoofdfoto */
  photos:     string[];
  /** Rond label linksboven, bijv. "In bloei" of "Nieuw" */
  badge:      string | null;
  villageLabel: string | null;
  /** Afstand vanaf de gebruiker ("2,3 km"), alleen met GPS */
  distanceLabel?: string | null;
  status?:    LocationPartnerStatus;
  isPartner?: boolean;
  /** Eerste kaart: foto's direct laden */
  priority?:  boolean;
  onClick:    () => void;
};

function Photo({ src, alt, priority, sizes }: { src: string; alt: string; priority?: boolean; sizes: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-3">
      <Image src={src} loader={unsplashLoader(src)} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}

export function FeaturedCard({ location, photos, badge, villageLabel, distanceLabel = null, status, isPartner = false, priority = false, onClick }: Props) {
  const { t } = useT();
  const ref = useRef<HTMLButtonElement>(null);
  usePartnerImpression(ref, location.id, "list");

  const images = Array.from(new Set([location.image_url, ...photos].filter((s): s is string => !!s))).slice(0, 3);
  const [titleMain, titleSub] = location.title.split(" · ");

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="block w-full text-left rounded-2xl active:scale-[0.99] transition-transform duration-fast
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-surface"
    >
      <div className="relative h-56 w-full overflow-hidden rounded-2xl shadow-card bg-surface-3">
        {images.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center bg-primary-subtle text-primary">
            <Flower2 size={44} aria-hidden />
          </div>
        ) : images.length === 1 ? (
          <Photo src={images[0]} alt={location.title} priority={priority} sizes="(max-width: 480px) 100vw, 480px" />
        ) : images.length === 2 ? (
          <div className="grid h-full grid-cols-2 gap-1">
            <Photo src={images[0]} alt={location.title} priority={priority} sizes="50vw" />
            <Photo src={images[1]} alt="" sizes="50vw" />
          </div>
        ) : (
          <div className="grid h-full grid-cols-2 grid-rows-2 gap-1">
            <div className="row-span-2"><Photo src={images[0]} alt={location.title} priority={priority} sizes="50vw" /></div>
            <Photo src={images[1]} alt="" sizes="50vw" />
            <Photo src={images[2]} alt="" sizes="50vw" />
          </div>
        )}

        {badge && (
          <span className="absolute left-3 top-3 flex h-[68px] w-[68px] items-center justify-center rounded-full p-1.5
                           bg-primary text-on-primary text-center text-[11px] font-bold uppercase leading-tight tracking-wide shadow-md">
            {badge}
          </span>
        )}
        {status && (
          <span className="absolute bottom-2 right-2"><LocationStatusBadge status={status} /></span>
        )}
      </div>

      <div className="pt-3 px-0.5">
        <h3 className="font-display text-headline leading-snug text-ink line-clamp-2">
          {titleMain}
          {titleSub && <span className="text-ink-2"> · {titleSub}</span>}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {location.bloom_status && <BloomBadge status={location.bloom_status} />}
          {isPartner && <PartnerBadge />}
          <span className="text-caption text-ink-3">
            {t(`category.${location.category}`)}{villageLabel ? ` · ${villageLabel}` : ""}{distanceLabel ? ` · ${distanceLabel}` : ""}
          </span>
        </div>
        {location.image_url && location.image_credit_name && location.image_credit_url && (
          <div className="mt-1">
            <PhotoCredit name={location.image_credit_name} url={location.image_credit_url} linked={false} />
          </div>
        )}
      </div>
    </button>
  );
}
