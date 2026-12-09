"use client";

import { useT } from "@/lib/i18n-context";
import { HintBubble, markHintDone } from "@/components/ui/HintBubble";

// Kort wolkje bij het scanicoon, zodat mensen weten wat het is.
const HINT_KEY = "tulipday_scan_hint_count";

export function markScanHintDone() {
  markHintDone(HINT_KEY);
}

export function ScanHint({ side, hidden = false, onOpen }: {
  side: "below" | "right";
  hidden?: boolean;
  onOpen: () => void;
}) {
  const { t } = useT();
  return <HintBubble storageKey={HINT_KEY} text={t("scan.hint")} side={side} hidden={hidden} onOpen={onOpen} />;
}
