"use client";

// Kop van de homepagina: logo links, bloemenscan en hulp rechts, met daaronder
// een korte statusregel (bloei vandaag of aftellen tot het seizoen).

import Image from "next/image";
import { LifeBuoy } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { IconButton } from "@/components/ui/IconButton";
import { ScanFlowerIcon } from "@/components/scan/ScanFlowerIcon";
import { ScanHint } from "@/components/scan/ScanHint";

// Dagen tot 1 februari: daar begint het bloeiseizoen (zelfde regel als isBloomSeason)
function daysUntilSeason(now: Date): number {
  const year  = now.getMonth() >= 1 ? now.getFullYear() + 1 : now.getFullYear();
  const start = new Date(year, 1, 1);
  return Math.max(1, Math.ceil((start.getTime() - now.getTime()) / 86_400_000));
}

type Props = {
  inSeason:     boolean;
  /** Aantal velden in (volle) bloei; null zolang de data laadt */
  bloomCount:   number | null;
  onScan:       () => void;
  /** Scanwolkje verbergen (rondleiding of scan open) */
  hideScanHint: boolean;
  onHelp:       () => void;
};

export function HomeHeader({ inSeason, bloomCount, onScan, hideScanHint, onHelp }: Props) {
  const { t } = useT();
  const days  = daysUntilSeason(new Date());

  const status = !inSeason
    ? t(days === 1 ? "home.season_countdown_one" : "home.season_countdown", { count: days })
    : bloomCount == null
    ? null
    : bloomCount > 0
    ? t(bloomCount === 1 ? "home.status_in_bloom_one" : "home.status_in_bloom", { count: bloomCount })
    : t("home.status_no_bloom");

  return (
    <header className="px-5 pt-safe">
      <div className="flex items-start justify-between gap-3 pt-4">
        {/* logo.png heeft veel transparante rand: toon alleen het beeldmerk + woordmerk */}
        <div className="relative h-[46px] w-[150px] flex-shrink-0 overflow-visible">
          <Image src="/logo.png" alt="TulipDay" width={272} height={182} priority
                 className="pointer-events-none absolute left-[-55px] top-[-64px] w-[272px] max-w-none h-auto" />
        </div>
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1 -mr-2">
            <div className="relative">
              <IconButton variant="ghost" aria-label={t("scan.open")} onClick={onScan} className="text-primary">
                <ScanFlowerIcon size={24} />
              </IconButton>
              <ScanHint side="below" hidden={hideScanHint} onOpen={onScan} />
            </div>
            <IconButton variant="ghost" aria-label={t("home.help")} onClick={onHelp} className="text-ink">
              <LifeBuoy size={22} aria-hidden />
            </IconButton>
          </div>
          <p className="text-caption font-bold text-primary min-h-[16px] text-right" aria-live="polite">
            {status}
          </p>
        </div>
      </div>
    </header>
  );
}
