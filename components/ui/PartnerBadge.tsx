"use client";

// Label voor plekken met een actief Plus- of Premium-partnerpakket, zodat
// uitgelichte vermeldingen altijd herkenbaar zijn als partner.

import { Handshake } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { Badge } from "@/components/ui/Badge";

export function PartnerBadge({ className = "" }: { className?: string }) {
  const { t } = useT();
  return (
    <Badge tone="primary" icon={<Handshake size={12} aria-hidden />} className={className}>
      {t("partner.label")}
    </Badge>
  );
}
