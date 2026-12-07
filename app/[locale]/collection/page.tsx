"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Flower2, WifiOff } from "lucide-react";
import { fetchFinds, findPhotos, summarize } from "@/lib/flowerFinds";
import { BULB_KEYS, fetchBloomingFields } from "@/lib/flowerScan";
import { useT } from "@/lib/i18n-context";
import { CollectionGrid } from "@/components/scan/CollectionGrid";
import { FlowerScanSheet } from "@/components/scan/FlowerScanSheet";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Collection } from "@/lib/flowerFinds";
import type { BulbKey } from "@/lib/flowerScan";

export default function CollectionPage() {
  const { t } = useT();
  const router = useRouter();
  const [collection, setCollection] = useState<Collection | null>(null);
  const [photos, setPhotos] = useState<Partial<Record<BulbKey, string>>>({});
  const [blooming, setBlooming] = useState<Partial<Record<BulbKey, string>>>({});
  const [scanOpen, setScanOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const finds = await fetchFinds();
    setFailed(finds === null);
    if (finds === null) return;
    const next = summarize(finds);
    setCollection(next);
    setPhotos(findPhotos());

    // Waar ontbrekende soorten nu bloeien (eerste veld per soort)
    const missing = BULB_KEYS.filter((key) => !next.bulbs[key]);
    const entries = await Promise.all(missing.map(async (key) => {
      const fields = await fetchBloomingFields(key).catch(() => []);
      return [key, fields[0]?.title] as const;
    }));
    setBlooming(Object.fromEntries(entries.filter(([, title]) => title)) as Partial<Record<BulbKey, string>>);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="min-h-screen pb-safe-nav bg-surface">
      <header className="px-5 pt-safe bg-surface-2 border-b border-line">
        <div className="flex items-center gap-3 pt-6 pb-4">
          <IconButton variant="ghost" aria-label={t("common.back")} onClick={() => router.back()}>
            <ChevronLeft size={20} aria-hidden />
          </IconButton>
          <div className="w-10 h-10 rounded-full bg-primary-subtle flex items-center justify-center flex-shrink-0">
            <Flower2 size={20} className="text-primary" aria-hidden />
          </div>
          <h1 className="text-title text-ink">{t("scan.collection_title")}</h1>
        </div>
      </header>

      <main className="px-4 pt-4">
        {failed && !collection ? (
          <EmptyState
            icon={<WifiOff size={28} aria-hidden />}
            title={t("scan.collection_error")}
            tone="error"
            actionLabel={t("common.retry")}
            onAction={() => { setFailed(false); void load(); }}
          />
        ) : collection ? (
          <CollectionGrid collection={collection} photos={photos} blooming={blooming} onScan={() => setScanOpen(true)} />
        ) : (
          <div className="grid grid-cols-2 gap-3" aria-busy="true">
            {BULB_KEYS.slice(0, 6).map((key) => <Skeleton key={key} className="aspect-[4/5] w-full rounded-2xl" />)}
          </div>
        )}
      </main>

      <FlowerScanSheet open={scanOpen} onClose={() => setScanOpen(false)} onCollected={() => void load()} />
    </div>
  );
}
