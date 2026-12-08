"use client";

import Image from "next/image";
import { Flower2 } from "lucide-react";
import { BULB_KEYS } from "@/lib/flowerScan";
import { useT } from "@/lib/i18n-context";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScanFlowerIcon } from "@/components/scan/ScanFlowerIcon";
import type { Collection } from "@/lib/flowerFinds";
import type { BulbKey } from "@/lib/flowerScan";

export function CollectionGrid({
  collection, photos, blooming, onScan,
}: {
  collection: Collection;
  /** Miniatuur per gevonden soort (op het toestel). */
  photos: Partial<Record<BulbKey, string>>;
  /** Naam van een veld waar een ontbrekende soort nu bloeit. */
  blooming: Partial<Record<BulbKey, string>>;
  onScan: () => void;
}) {
  const { t, locale } = useT();
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

  if (collection.count === 0 && collection.others.length === 0) {
    return (
      <EmptyState
        icon={<Flower2 size={28} aria-hidden />}
        title={t("scan.collection_empty")}
        description={t("scan.intro")}
        actionLabel={t("scan.open")}
        onAction={onScan}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-headline text-ink">
          {t("scan.collection_count", { count: collection.count, total: BULB_KEYS.length })}
        </p>
        <Button size="sm" icon={<ScanFlowerIcon size={18} />} onClick={onScan}>
          {t("scan.open")}
        </Button>
      </div>

      <ul className="grid grid-cols-2 gap-3">
        {BULB_KEYS.map((key) => {
          const find = collection.bulbs[key];
          const name = t(`flower.${key}`);
          const photo = photos[key];
          return (
            <li
              key={key}
              aria-label={name}
              className={[
                "overflow-hidden rounded-2xl border bg-surface-2",
                find ? "border-line shadow-card" : "border-dashed border-line-strong",
              ].join(" ")}
            >
              <div className="relative flex aspect-square items-center justify-center bg-surface-3">
                {find && photo ? (
                  <Image src={photo} alt="" fill unoptimized className="object-cover" />
                ) : (
                  <Flower2 size={36} aria-hidden className={find ? "text-primary" : "text-ink-3 opacity-[0.4]"} />
                )}
              </div>
              <div className="p-3">
                <p className={`text-label font-semibold truncate ${find ? "text-ink" : "text-ink-3"}`}>{name}</p>
                {find ? (
                  <p className="text-caption text-ink-2">{date(find.foundAt)}</p>
                ) : blooming[key] ? (
                  <p className="text-caption text-ink-3 line-clamp-2">
                    {t("scan.collection_blooming_at", { field: blooming[key] as string })}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {collection.others.length > 0 && (
        <section>
          <h2 className="text-label font-semibold text-ink mb-2">{t("scan.collection_others")}</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface-2">
            {collection.others.map((f) => (
              <li key={f.commonName.toLowerCase()} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="truncate text-body text-ink">{f.commonName}</span>
                <span className="flex-shrink-0 text-caption text-ink-3">{date(f.foundAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
