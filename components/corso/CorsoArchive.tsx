"use client";

// Foto's van een eerdere corso (Wikimedia Commons), horizontaal scrollbaar,
// met naamsvermelding per foto.

import Image from "next/image";
import { useT } from "@/lib/i18n-context";
import { CORSO_ARCHIVE, CORSO_ARCHIVE_YEAR } from "@/lib/corsoArchive";
import { PhotoCredit } from "@/components/ui/PhotoCredit";

export function CorsoArchive() {
  const { t } = useT();
  return (
    <section aria-labelledby="corso-archive-title" className="pt-2 pb-4">
      <div className="px-4">
        <h2 id="corso-archive-title" className="text-headline text-ink">
          {t("corso.archive_title", { year: CORSO_ARCHIVE_YEAR })}
        </h2>
        <p className="text-caption text-ink-3">{t("corso.archive_subtitle")}</p>
      </div>
      <ul className="mt-3 flex gap-3 overflow-x-auto scrollbar-hide px-4 snap-x snap-mandatory">
        {CORSO_ARCHIVE.map((photo, i) => (
          <li key={photo.src} className="w-64 flex-shrink-0 snap-start">
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-3">
              <Image
                src={photo.src}
                alt={t("corso.archive_alt", { n: i + 1, year: CORSO_ARCHIVE_YEAR })}
                fill
                sizes="256px"
                className="object-cover"
              />
            </div>
            <PhotoCredit name={photo.creditName} url={photo.creditUrl} className="mt-1.5" />
          </li>
        ))}
      </ul>
    </section>
  );
}
