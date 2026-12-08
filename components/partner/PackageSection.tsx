"use client";

// "Je pakket" in het partnerportaal: pakket, looptijd en status (RLS: alleen
// de eigen pakketten). Met een actief Premium-pakket kan de partner hier zijn
// aanbieding invullen; opslaan gaat via de route handler /api/partner/offer.

import { useCallback, useEffect, useId, useState } from "react";
import { BadgeCheck, Tag } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { getPartnerPackages, savePartnerOffer } from "@/lib/partner/queries";
import { packageStatus, type PackageStatus } from "@/lib/partnerPackages";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import type { PartnerPackage } from "@/lib/partner/types";

const OFFER_MAX = 140;
const CONTACT_EMAIL = "hello@tulipday.online";

// Welk pakket we tonen als er meerdere zijn: eerst het lopende
const STATUS_ORDER: PackageStatus[] = ["active", "upcoming", "unpaid", "expired"];
const STATUS_TONE = { active: "success", upcoming: "info", unpaid: "warning", expired: "neutral" } as const;

function pickPackage(packages: PartnerPackage[]): { pkg: PartnerPackage; status: PackageStatus } | null {
  for (const status of STATUS_ORDER) {
    const pkg = packages.find((p) => packageStatus(p) === status);
    if (pkg) return { pkg, status };
  }
  return null;
}

interface Props {
  partnerId:    string;
  initialOffer: string | null;
}

export function PackageSection({ partnerId, initialOffer }: Props) {
  const { t, locale } = useT();
  const offerId = useId();
  const [packages, setPackages] = useState<PartnerPackage[] | null>(null);
  const [offer, setOffer]       = useState(initialOffer ?? "");
  const [savedOffer, setSaved]  = useState(initialOffer ?? "");
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    setPackages((await getPartnerPackages(partnerId)) ?? []);
  }, [partnerId]);

  useEffect(() => { load(); }, [load]);

  const formatDate = (day: string) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  async function handleSave() {
    setSaving(true);
    const ok = await savePartnerOffer(partnerId, offer);
    setSaving(false);
    if (!ok) { toast.error(t("partner_portal.package.offer_error")); return; }
    setSaved(offer.trim());
    toast.success(t("partner_portal.package.offer_saved"));
  }

  const current = packages ? pickPackage(packages) : null;

  return (
    <section className="mt-10" aria-labelledby="partner-package-title">
      <h2 id="partner-package-title" className="text-headline text-ink">{t("partner_portal.package.title")}</h2>

      {packages === null ? (
        <Skeleton className="h-28 rounded-2xl mt-4" />
      ) : !current ? (
        <Card className="mt-4">
          <p className="text-body text-ink">{t("partner_portal.package.none")}</p>
          <p className="text-label font-normal text-ink-3 mt-1">{t("partner_portal.package.none_hint", { email: CONTACT_EMAIL })}</p>
        </Card>
      ) : (
        <Card className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-title text-ink">
              <BadgeCheck size={20} className="text-primary flex-shrink-0" aria-hidden />
              {t(`partner_portal.package.tier_${current.pkg.tier}`)}
            </p>
            <Badge tone={STATUS_TONE[current.status]}>
              {t(`partner_portal.package.status_${current.status}`, { date: formatDate(current.pkg.starts_at) })}
            </Badge>
          </div>
          <p className="text-label font-normal text-ink-2 mt-2">
            {t("partner_portal.package.period", { from: formatDate(current.pkg.starts_at), to: formatDate(current.pkg.ends_at) })}
          </p>
          <p className="text-label font-normal text-ink-3 mt-2">{t(`partner_portal.package.includes_${current.pkg.tier}`)}</p>
        </Card>
      )}

      {current?.status === "active" && current.pkg.tier === "premium" && (
        <Card className="mt-4">
          <label htmlFor={offerId} className="flex items-center gap-1.5 text-body font-bold text-ink">
            <Tag size={16} className="text-primary flex-shrink-0" aria-hidden />
            {t("partner_portal.package.offer_title")}
          </label>
          <p className="text-label font-normal text-ink-3 mt-1 mb-3">{t("partner_portal.package.offer_intro")}</p>
          <textarea
            id={offerId}
            value={offer}
            onChange={(e) => setOffer(e.target.value.slice(0, OFFER_MAX))}
            rows={3}
            maxLength={OFFER_MAX}
            placeholder={t("partner_portal.package.offer_placeholder")}
            className="w-full px-3 py-2 rounded-xl text-body resize-none bg-surface-3 text-ink border border-line placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <p className="text-caption font-mono mt-1 text-right text-ink-3">{offer.length}/{OFFER_MAX}</p>
          <Button
            fullWidth
            className="mt-3"
            loading={saving}
            disabled={offer.trim() === savedOffer}
            onClick={handleSave}
          >
            {t("partner_portal.package.offer_save")}
          </Button>
        </Card>
      )}
    </section>
  );
}
