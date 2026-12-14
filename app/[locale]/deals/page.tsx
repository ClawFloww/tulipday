"use client";

// Deals: alle plekken met een actieve Premium-aanbieding (view
// partner_listings, partners.offer_text). Verlopen pakketten staan er vanzelf
// niet meer in.

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, ChevronRight, Tag, TicketPercent, WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { locationPath } from "@/lib/links";
import { isCurrentlyOpen } from "@/lib/openingHours";
import { loadPartnerListings } from "@/lib/partnerListings";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/Badge";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Location } from "@/lib/types";
import { unsplashLoader } from "@/lib/unsplash";

type DealLocation = Pick<Location, "id" | "slug" | "title" | "category" | "image_url" | "bloom_status" | "opening_hours">;
type Deal = { location: DealLocation; offer: string };

export default function DealsPage() {
  const { t }      = useT();
  const router     = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setDeals(null);
    const listings = await loadPartnerListings();
    const offers = new Map<string, string>();
    listings.forEach((l, id) => { if (l.tier === "premium" && l.offer) offers.set(id, l.offer); });
    if (offers.size === 0) { setDeals([]); return; }

    const { data, error } = await supabase
      .from("locations")
      .select("id, slug, title, category, image_url, bloom_status, opening_hours")
      .eq("is_active", true)
      .in("id", Array.from(offers.keys()));
    if (error) { setFailed(true); return; }
    const rows = (data ?? []) as DealLocation[];
    setDeals(
      rows
        .map((location) => ({ location, offer: offers.get(location.id) ?? "" }))
        .sort((a, b) => a.location.title.localeCompare(b.location.title)),
    );
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-screen bg-surface pb-safe-nav">
      <header className="border-b border-line bg-surface-2 px-3 pb-4 pt-safe">
        <div className="flex items-center gap-2 pt-3">
          <IconButton variant="ghost" aria-label={t("common.back")} onClick={() => router.back()}>
            <ArrowLeft size={20} />
          </IconButton>
          <div>
            <h1 className="font-display text-title leading-tight text-ink">{t("deals.page_title")}</h1>
            <p className="text-caption text-ink-3">{t("deals.page_subtitle")}</p>
          </div>
        </div>
      </header>

      <div className="space-y-3 px-4 pt-4">
        {failed ? (
          <EmptyState tone="error" icon={<WifiOff size={28} />} title={t("deals.error_title")}
                      description={t("deals.error_text")} actionLabel={t("common.retry")} onAction={load} />
        ) : deals === null ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)
        ) : deals.length === 0 ? (
          <EmptyState icon={<TicketPercent size={28} />} title={t("deals.empty_title")} description={t("deals.empty_text")} />
        ) : (
          deals.map(({ location, offer }) => {
            // Bloemvelden: bloeistatus; horeca, fietsverhuur enz.: nu open of gesloten
            const isField = location.category === "flower_field";
            const isOpen  = isField ? null : isCurrentlyOpen(location.opening_hours);
            return (
            <Card key={location.id} padding="none" onClick={() => router.push(locationPath(locale, location.slug))}
                  aria-label={location.title}>
              <div className="flex gap-3 p-3">
                <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-xl bg-surface-3">
                  {location.image_url && (
                    <Image src={location.image_url} loader={unsplashLoader(location.image_url)} alt="" fill sizes="80px" className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-caption font-bold uppercase tracking-wide text-primary">
                      {t(`category.${location.category}`)}
                    </p>
                    <PartnerBadge />
                  </div>
                  <h2 className="text-body font-bold leading-tight text-ink line-clamp-2">{location.title}</h2>
                  {isField && location.bloom_status && <BloomBadge status={location.bloom_status} />}
                  {isOpen !== null && (
                    <Badge tone={isOpen ? "success" : "danger"}>{t(isOpen ? "map.open_now" : "map.closed_now")}</Badge>
                  )}
                </div>
                <ChevronRight size={18} className="mt-1 flex-shrink-0 self-center text-ink-3" aria-hidden />
              </div>
              <p className="flex items-start gap-2 border-t border-line bg-primary-subtle px-3 py-2.5 text-body text-ink">
                <Tag size={16} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden />
                <span>{offer}</span>
              </p>
            </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
