"use client";

// Huidige status van een partner_location in een opvallende kaart. Twee
// modi: operational (open/dicht + drukte) en bloom (de bloeistatus die
// bezoekers in de app zien). Zonder update een vriendelijke lege staat.

import { formatDistanceToNow } from "date-fns";
import { de, enGB, es, fr, nl, zhCN } from "date-fns/locale";
import { useT } from "@/lib/i18n-context";
import { BLOOM_TONE } from "@/lib/bloomStatus";
import { Card } from "@/components/ui/Card";
import type { CurrentBloomStatus, CurrentOperationalStatus, OperationalStatus } from "@/lib/partner/types";

const DATE_LOCALE = { nl, en: enGB, de, fr, es, zh: zhCN } as const;

// Volledige klassenamen, zodat Tailwind ze vindt
export const OPERATIONAL_DOT: Record<OperationalStatus, string> = {
  open:         "bg-success",
  closing_soon: "bg-warning",
  closed:       "bg-danger",
};

const OPERATIONAL_TEXT: Record<OperationalStatus, string> = {
  open:         "text-success",
  closing_soon: "text-warning",
  closed:       "text-danger",
};

const BLOOM_TEXT = { success: "text-success", warning: "text-warning", neutral: "text-ink" } as const;

interface Props {
  mode:   "operational" | "bloom";
  op?:    CurrentOperationalStatus | null;
  bloom?: CurrentBloomStatus | null;
}

export function StatusBadge({ mode, op, bloom }: Props) {
  const { t, locale } = useT();

  function updated(iso: string | null) {
    if (!iso) return null;
    const time = formatDistanceToNow(new Date(iso), {
      locale: DATE_LOCALE[locale as keyof typeof DATE_LOCALE] ?? nl,
      addSuffix: true,
    });
    return <p className="text-caption mt-3 text-ink-3">{t("partner_portal.updated", { time })}</p>;
  }

  function notesLine(notes: string | null) {
    if (!notes) return null;
    return <p className="text-label font-normal italic mt-2 text-ink-2">“{notes}”</p>;
  }

  const heading = (
    <p className="text-caption font-bold uppercase tracking-wider text-primary mb-2">
      {t(mode === "bloom" ? "partner_portal.current_bloom" : "partner_portal.current_status")}
    </p>
  );

  // Lege staat: nog geen update (of bloeistatus leeg, bv. buiten het seizoen)
  const empty = mode === "operational" ? !op : !bloom?.status;
  if (empty) {
    return (
      <Card padding="lg">
        {heading}
        <p className="text-body font-bold text-ink-2">{t("partner_portal.no_update")}</p>
        <p className="text-label font-normal mt-1 text-ink-3">
          {t(mode === "operational" ? "partner_portal.no_update_operational" : "partner_portal.no_update_bloom")}
        </p>
      </Card>
    );
  }

  if (mode === "operational" && op) {
    return (
      <Card padding="lg">
        {heading}
        <p className={`text-title flex items-center gap-2 ${OPERATIONAL_TEXT[op.status]}`}>
          <span className={`block h-3 w-3 rounded-full ${OPERATIONAL_DOT[op.status]}`} aria-hidden />
          {t(`partner_status.${op.status}`)}
          {op.crowd_level && (
            <span className="text-headline font-semibold text-ink-2">
              · {t(`partner_status.crowd_${op.crowd_level}`)}
            </span>
          )}
        </p>
        {notesLine(op.notes)}
        {updated(op.updated_at)}
      </Card>
    );
  }

  if (!bloom?.status) return null;
  const tone = BLOOM_TONE[bloom.status];
  return (
    <Card padding="lg">
      {heading}
      <p className={`text-title flex items-center gap-2 ${BLOOM_TEXT[tone.tone]}`}>
        <span className={`block h-3 w-3 rounded-full ${tone.dot}`} aria-hidden />
        {t(`bloom.${bloom.status}`)}
      </p>
      {notesLine(bloom.notes)}
      {updated(bloom.updated_at)}
    </Card>
  );
}
