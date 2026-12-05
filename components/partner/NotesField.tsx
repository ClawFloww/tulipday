"use client";

// Optionele korte opmerking (max. 100 tekens) in beide partnerformulieren.

import { useId } from "react";
import { useT } from "@/lib/i18n-context";

const MAX = 100;

interface Props {
  value:       string;
  onChange:    (value: string) => void;
  placeholder: string;
}

export function NotesField({ value, onChange, placeholder }: Props) {
  const { t } = useT();
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="block text-caption font-bold uppercase tracking-wider text-ink-3 mb-2">
        {t("partner_portal.field_notes")}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, MAX))}
        rows={2}
        maxLength={MAX}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-xl text-body resize-none bg-surface-3 text-ink border border-line placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />
      <p className="text-caption font-mono mt-1 text-right text-ink-3">
        {value.length}/{MAX}
      </p>
    </div>
  );
}
