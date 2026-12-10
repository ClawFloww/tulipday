"use client";

import { useT } from "@/lib/i18n-context";

const UTM = "utm_source=tulipday&utm_medium=referral";
const LINK_CLASS =
  "underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

const COMMONS_PREFIX = "https://commons.wikimedia.org/";

// Naamsvermelding van de fotograaf. Unsplash: volgens de API-richtlijnen (met utm).
// Wikimedia Commons: herkend aan de link naar de bestandspagina; de licentie staat
// in de naam ("Fotograaf (CC BY-SA 4.0)") en de link gaat naar de bestandspagina.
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
  const isCommons = url.startsWith(COMMONS_PREFIX);
  const source = isCommons ? "Wikimedia Commons" : "Unsplash";

  if (!linked) {
    return (
      <p className={`truncate text-caption text-ink-3 ${className}`}>
        {t("location.photo_by")} {name} {t("location.photo_on")} {source}
      </p>
    );
  }

  return (
    <p className={`text-caption text-ink-3 ${className}`}>
      {t("location.photo_by")}{" "}
      <a href={isCommons ? url : `${url}?${UTM}`} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        {name}
      </a>{" "}
      {t("location.photo_on")}{" "}
      <a
        href={isCommons ? url : `https://unsplash.com?${UTM}`}
        target="_blank"
        rel="noopener noreferrer"
        className={LINK_CLASS}
      >
        {source}
      </a>
    </p>
  );
}
