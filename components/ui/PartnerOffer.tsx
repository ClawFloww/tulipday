"use client";

// Aanbieding van een partner met een actief Premium-pakket. De tekst vult de
// partner zelf in het portaal in (partners.offer_text, max. 140 tekens).

import { Tag } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import type { PartnerListing } from "@/lib/partnerListings";

export function PartnerOffer({ listing, className = "" }: { listing: PartnerListing | undefined; className?: string }) {
  const { t } = useT();
  if (listing?.tier !== "premium" || !listing.offer) return null;
  return (
    <section className={`rounded-2xl border border-line bg-primary-subtle p-4 ${className}`} aria-label={t("partner.offer_title")}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-label font-bold text-primary">
          <Tag size={14} aria-hidden /> {t("partner.offer_title")}
        </p>
        <PartnerBadge />
      </div>
      <p className="text-body text-ink">{listing.offer}</p>
    </section>
  );
}
