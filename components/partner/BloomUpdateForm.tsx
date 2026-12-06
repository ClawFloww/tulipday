"use client";

// Formulier voor bloemenveld-partners: dezelfde vier bloeistatussen als de
// app (early → blooming → peak → ending) + optionele opmerking. Gaat via
// partner_report_bloom, die ook locations.bloom_status bijwerkt.

import { useState } from "react";
import { useT } from "@/lib/i18n-context";
import { BLOOM_STATUSES, BLOOM_TONE } from "@/lib/bloomStatus";
import { success, warning } from "@/lib/haptics";
import { reportPartnerBloom } from "@/lib/partner/queries";
import { Button } from "@/components/ui/Button";
import { NotesField } from "@/components/partner/NotesField";
import type { BloomStatus } from "@/lib/types";

interface Props {
  partnerLocationId: string;
  onDone:            () => void;
}

export function BloomUpdateForm({ partnerLocationId, onDone }: Props) {
  const { t } = useT();
  const [status,     setStatus]     = useState<BloomStatus | null>(null);
  const [notes,      setNotes]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!status) return;
    setSubmitting(true);
    setError(null);
    const result = await reportPartnerBloom({ partnerLocationId, status, notes: notes.trim() || null });
    if (result === "ok") {
      success();
      onDone();
      return;
    }
    warning();
    setError(t(result === "error" ? "partner_portal.save_error" : `partner_portal.${result}`));
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset>
        <legend className="text-caption font-bold uppercase tracking-wider text-ink-3 mb-2">
          {t("partner_portal.field_bloom")}
        </legend>
        <div className="grid grid-cols-1 gap-2">
          {BLOOM_STATUSES.map((value) => {
            const active = status === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(value)}
                className={[
                  "min-h-touch rounded-xl px-4 py-3 text-body font-bold text-left flex items-center gap-3 border-[1.5px]",
                  "transition-transform duration-fast ease-out-soft active:scale-[0.99]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  active ? "border-primary bg-primary-subtle text-primary" : "border-transparent bg-surface-3 text-ink",
                ].join(" ")}
              >
                <span className={`block h-2.5 w-2.5 rounded-full ${BLOOM_TONE[value].dot}`} aria-hidden />
                {t(`bloom.${value}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <NotesField
        value={notes}
        onChange={setNotes}
        placeholder={t("partner_portal.notes_placeholder_bloom")}
      />

      {error && (
        <p role="alert" className="text-label text-danger">{error}</p>
      )}

      <Button type="submit" size="lg" fullWidth loading={submitting} disabled={!status || submitting}>
        {t("partner_portal.submit")}
      </Button>
    </form>
  );
}
