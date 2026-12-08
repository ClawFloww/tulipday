"use client";

// Volledig dashboard: begroeting, huidige status en een knop die een
// BottomSheet opent (BloomUpdateForm voor bloemenvelden, OperationalUpdateForm
// voor de rest). Na een geslaagde update herladen we de status en tonen we
// een toast.

import { useCallback, useEffect, useState } from "react";
import { MapPin, Pencil, Store, Tag } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { isBloomSeason } from "@/lib/bloomStatus";
import { getCurrentBloomStatus, getCurrentOperationalStatus } from "@/lib/partner/queries";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import { PartnerHeader } from "@/components/partner/PartnerHeader";
import { StatusBadge } from "@/components/partner/StatusBadge";
import { OperationalUpdateForm } from "@/components/partner/OperationalUpdateForm";
import { BloomUpdateForm } from "@/components/partner/BloomUpdateForm";
import { PartnerStatsSection } from "@/components/partner/PartnerStatsSection";
import { PackageSection } from "@/components/partner/PackageSection";
import type { CurrentBloomStatus, CurrentOperationalStatus, PartnerSession } from "@/lib/partner/types";

const CONTACT_EMAIL = "hello@tulipday.online";

interface Props {
  session: PartnerSession;
}

export function DashboardClient({ session }: Props) {
  const { t } = useT();

  // Een partner kan meerdere locaties beheren (bv. een horecaketen met twee
  // vestigingen). Standaard staat de eerste geselecteerd; bij één locatie
  // tonen we de kiezer niet.
  const locations = session.partnerLocations;
  const [selectedId, setSelectedId] = useState(locations[0]?.id ?? "");
  const loc = locations.find((l) => l.id === selectedId) ?? locations[0];

  const [sheetOpen, setSheetOpen] = useState(false);
  const [loading,   setLoading]   = useState(true);
  const [op,    setOp]    = useState<CurrentOperationalStatus | null>(null);
  const [bloom, setBloom] = useState<CurrentBloomStatus | null>(null);

  const isBloom   = loc?.category === "bollenveld";
  const canReport = !isBloom || isBloomSeason();

  const refresh = useCallback(async () => {
    if (!loc) return;
    // Reset allebei, zodat er bij het wisselen van locatie geen status van de
    // vorige locatie blijft staan terwijl de nieuwe nog laadt.
    setLoading(true);
    setBloom(null);
    setOp(null);
    if (isBloom) {
      setBloom(await getCurrentBloomStatus(loc.location_id));
    } else {
      setOp(await getCurrentOperationalStatus(loc.id));
    }
    setLoading(false);
  }, [loc, isBloom]);

  useEffect(() => { refresh(); }, [refresh]);

  if (!loc) {
    return (
      <div className="min-h-screen">
        <PartnerHeader />
        <EmptyState
          icon={<Store size={28} />}
          title={t("partner_portal.no_location_title")}
          description={t("partner_portal.no_location", { email: CONTACT_EMAIL })}
          className="mt-10"
        />
      </div>
    );
  }

  function handleUpdated() {
    setSheetOpen(false);
    toast.success(t("partner_portal.updated_toast"));
    refresh();
  }

  const category = t(`partner_portal.category.${loc.category}`);

  return (
    <div className="min-h-screen">
      <PartnerHeader />
      <main className="px-4 pt-6 pb-safe max-w-md mx-auto">
        <h1 className="text-title text-ink mb-1">
          {t("partner_portal.greeting", { name: session.partner.name })}
        </h1>

        {locations.length > 1 ? (
          <>
            <p className="text-body text-ink-2 mb-3">{t("partner_portal.choose_location")}</p>
            {/* Horizontaal scrollbare kiezer — past ook bij 5+ vestigingen op 390px */}
            <div className="flex gap-2 overflow-x-auto -mx-4 px-4 py-1 scrollbar-hide">
              {locations.map((l) => (
                <Chip key={l.id} selected={l.id === loc.id} onClick={() => setSelectedId(l.id)}>
                  {l.location?.title ?? t("partner_portal.location_fallback")}
                </Chip>
              ))}
            </div>
          </>
        ) : (
          loc.location && (
            <p className="text-body text-ink-2 flex items-center gap-1.5">
              <MapPin size={16} className="text-ink-3 flex-shrink-0" aria-hidden />
              {loc.location.title}
            </p>
          )
        )}
        <p className="text-label font-normal text-ink-3 mt-1.5 flex items-center gap-1.5">
          <Tag size={14} className="flex-shrink-0" aria-hidden />
          {category}
        </p>

        {/* Huidige status */}
        <div className="mt-6">
          {loading ? (
            <Skeleton className="h-32 rounded-2xl" />
          ) : (
            <StatusBadge mode={isBloom ? "bloom" : "operational"} op={op} bloom={bloom} />
          )}
        </div>

        {/* CTA — bloei melden kan alleen februari t/m mei (zie partner_report_bloom) */}
        <Button
          size="lg"
          fullWidth
          className="mt-5"
          icon={<Pencil size={18} aria-hidden />}
          disabled={!canReport}
          onClick={() => setSheetOpen(true)}
        >
          {t(isBloom ? "partner_portal.update_bloom" : "partner_portal.update_status")}
        </Button>
        {!canReport && (
          <p className="text-label font-normal text-ink-3 text-center mt-3">{t("partner_portal.off_season")}</p>
        )}

        {/* Pakket, looptijd en (Premium) de aanbieding */}
        <PackageSection partnerId={session.partner.id} initialOffer={session.partner.offer_text} />

        {/* Anonieme tellingen over alle locaties van deze partner */}
        <PartnerStatsSection partnerId={session.partner.id} />
      </main>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t(isBloom ? "partner_portal.update_bloom" : "partner_portal.update_status")}
        showClose
      >
        <div className="pt-2">
          {isBloom ? (
            <BloomUpdateForm key={loc.id} partnerLocationId={loc.id} onDone={handleUpdated} />
          ) : (
            <OperationalUpdateForm
              key={loc.id}
              partnerLocationId={loc.id}
              userId={session.userId}
              onDone={handleUpdated}
            />
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
