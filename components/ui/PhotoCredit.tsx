"use client";

import { useT } from "@/lib/i18n-context";

const UTM = "utm_source=tulipday&utm_medium=referral";
const LINK_CLASS =
  "underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

// Naamsvermelding fotograaf volgens de Unsplash API-richtlijnen.
// `linked={false}` binnen een klikbare of versleepbare kaart (geen geneste links).
export function PhotoCredit({
  name,
  url,
  linked = true,
  className = "",
}: {
  name:       string;
  url:        string;
  linked?:    boolean;
  className?: string;
}) {
  const { t } = useT();

  if (!linked) {
    return (
      <p className={`truncate text-caption text-ink-3 ${className}`}>
        {t("location.photo_by")} {name} {t("location.photo_on")} Unsplash
      </p>
    );
  }

  return (
    <p className={`text-caption text-ink-3 ${className}`}>
      {t("location.photo_by")}{" "}
      <a href={`${url}?${UTM}`} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        {name}
      </a>{" "}
      {t("location.photo_on")}{" "}
      <a href={`https://unsplash.com?${UTM}`} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        Unsplash
      </a>
    </p>
  );
}
