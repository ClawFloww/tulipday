"use client";

// Sheet bij het aantikken van een locatie op de kaart: foto, bloeistatus en
// "Navigeer hierheen" (in-app navigatie op de fiets). Niet-modaal, zodat de kaart erboven bedienbaar blijft.

import { useEffect } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { ChevronRight, ExternalLink, MapPin, Navigation } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { track } from "@/lib/analytics";
import { isCurrentlyOpen } from "@/lib/openingHours";
import { trackPartnerEvent } from "@/lib/tracking/partnerEvents";
import { isHighlighted, usePartnerListings } from "@/lib/partnerListings";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { BloomForecastLine } from "@/components/ui/BloomForecastLine";
import { Badge } from "@/components/ui/Badge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import { PartnerOffer } from "@/components/ui/PartnerOffer";
import { PhotoCredit } from "@/components/ui/PhotoCredit";
import type { BloomForecast } from "@/lib/bloomForecast";
import type { Location } from "@/lib/types";
import { unsplashLoader } from "@/lib/unsplash";

export type SheetLocation = Pick<Location,
  "id" | "title" | "slug" | "latitude" | "longitude" | "category" |
  "bloom_status" | "address" | "image_url" | "image_credit_name" | "image_credit_url" | "opening_hours" | "website_url"
>;

const FALLBACK_IMAGE = "/images/route-fallback.jpg";

const WEBSITE_CATEGORIES: Location["category"][] = ["food", "attraction", "heritage", "bike_rental", "photo_spot"];

export function LocationSheet({
  location,
  forecast,
  onClose,
  onDetails,
}: {
  location: SheetLocation | null;
  forecast?: BloomForecast;
  onClose:  () => void;
  onDetails: () => void;
}) {
  const { t } = useT();
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const isOpen = location?.category === "food" ? isCurrentlyOpen(location.opening_hours) : null;

  const locationId = location?.id;
  const listings = usePartnerListings();
  const listing = locationId ? listings.get(locationId) : undefined;
  useEffect(() => {
    if (locationId) trackPartnerEvent(locationId, "card_viewed", { source: "map" });
  }, [locationId]);

  return (
    <BottomSheet open={location !== null} onClose={onClose} modal={false} showClose title={location?.title}>
      {location && (
        <div className="flex flex-col gap-4">
          <div className="relative w-full h-40 rounded-2xl overflow-hidden bg-surface-3">
            <Image
              src={location.image_url ?? FALLBACK_IMAGE}
              loader={unsplashLoader(location.image_url ?? FALLBACK_IMAGE)}
              alt={location.title}
              fill
              sizes="(max-width: 480px) 100vw, 480px"
              className="object-cover"
            />
          </div>
          {location.image_url && location.image_credit_name && location.image_credit_url && (
            <PhotoCredit name={location.image_credit_name} url={location.image_credit_url} className="-mt-3" />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge>{t(`category.${location.category}`)}</Badge>
            <BloomBadge status={location.bloom_status} />
            {isHighlighted(listing) && <PartnerBadge />}
            {isOpen !== null && (
              <Badge tone={isOpen ? "success" : "danger"}>{t(isOpen ? "map.open_now" : "map.closed_now")}</Badge>
            )}
          </div>
          {location.category === "flower_field" && (
            <BloomForecastLine forecast={forecast} bloomStatus={location.bloom_status} className="-mt-2" />
          )}

          {location.address && (
            <p className="flex items-center gap-1.5 text-caption text-ink-2">
              <MapPin size={14} className="flex-shrink-0" aria-hidden />
              <span className="truncate">{location.address}</span>
            </p>
          )}

          {WEBSITE_CATEGORIES.includes(location.category) && location.website_url && (
            <a
              href={location.website_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                track("website_click", { location_id: location.id, category: location.category, source: "map" });
                trackPartnerEvent(location.id, "cta_clicked", { cta: "website", source: "map" });
              }}
              className="-my-3 flex min-h-touch items-center gap-1.5 self-start rounded-lg text-label text-primary
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ExternalLink size={14} className="flex-shrink-0" aria-hidden />
              {t("location.visit_website")}
            </a>
          )}

          <PartnerOffer listing={listing} />

          <div className="flex gap-2">
            {location.latitude != null && location.longitude != null && (
              <Button
                fullWidth
                icon={<Navigation size={16} aria-hidden />}
                onClick={() => {
                  trackPartnerEvent(location.id, "cta_clicked", { cta: "directions", source: "map" });
                  const params = new URLSearchParams({
                    dest: `${location.latitude},${location.longitude}`,
                    name: location.title,
                    mode: "bike",
                    loc:  location.id,
                  });
                  router.push(`/${locale}/navigate?${params.toString()}`);
                }}
              >
                {t("map.navigate_here")}
              </Button>
            )}
            <Button variant="secondary" onClick={onDetails} className="flex-shrink-0">
              {t("map.details")}
              <ChevronRight size={16} aria-hidden />
            </Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
