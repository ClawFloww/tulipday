"use client";

// Formulier voor horeca/fietsverhuur/attractie/recreatiepark/accommodatie.
// Status (open/sluit binnenkort/dicht), drukte (alleen bij open) en een
// optionele opmerking. Gaat direct naar operational_updates; RLS zorgt dat
// alleen een actieve partner voor eigen locaties kan schrijven.

import { useState } from "react";
import { useT } from "@/lib/i18n-context";
import { success, warning } from "@/lib/haptics";
import { insertOperationalUpdate } from "@/lib/partner/queries";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { NotesField } from "@/components/partner/NotesField";
import { OPERATIONAL_DOT } from "@/components/partner/StatusBadge";
import type { CrowdLevel, OperationalStatus } from "@/lib/partner/types";

interface Props {
  partnerLocationId: string;
  userId:            string;
  onDone:            () => void;
}

const STATUSES: OperationalStatus[] = ["open", "closing_soon", "closed"];
const CROWDS:   CrowdLevel[]        = ["quiet", "normal", "busy", "full"];

export function OperationalUpdateForm({ partnerLocationId, userId, onDone }: Props) {
  const { t } = useT();
  const [status,     setStatus]     = useState<OperationalStatus | null>(null);
  const [crowd,      setCrowd]      = useState<CrowdLevel | null>(null);
  const [notes,      setNotes]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!status) return;
    setSubmitting(true);
    setError(null);
    try {
      await insertOperationalUpdate({
        partnerLocationId,
        status,
        crowdLevel: status === "open" ? crowd : null,
        notes:      notes.trim() || null,
        createdBy:  userId,
      });
      success();
      onDone();
    } catch {
      warning();
      setError(t("partner_portal.save_error"));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset>
        <legend className="text-caption font-bold uppercase tracking-wider text-ink-3 mb-2">
          {t("partner_portal.field_status")}
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {STATUSES.map((value) => {
            const active = status === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(value)}
                className={[
                  "min-h-[64px] rounded-xl px-2 py-3 text-label flex flex-col items-center justify-center gap-2 border-[1.5px]",
                  "transition-transform duration-fast ease-out-soft active:scale-95",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  active ? "border-primary bg-primary-subtle text-primary" : "border-transparent bg-surface-3 text-ink",
                ].join(" ")}
              >
                <span className={`block h-2.5 w-2.5 rounded-full ${OPERATIONAL_DOT[value]}`} aria-hidden />
                {t(`partner_status.${value}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      {status === "open" && (
        <fieldset>
          <legend className="text-caption font-bold uppercase tracking-wider text-ink-3 mb-2">
            {t("partner_portal.field_crowd")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {CROWDS.map((value) => (
              <Chip key={value} selected={crowd === value} onClick={() => setCrowd(value)}>
                {t(`partner_status.crowd_${value}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}

      <NotesField
        value={notes}
        onChange={setNotes}
        placeholder={t("partner_portal.notes_placeholder_operational")}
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
