"use client";

import { useEffect } from "react";
import { CloudRain, Home, RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

type Props = {
  error:    Error & { digest?: string };
  reset:    () => void;
  /** Waar "Terug naar home" heen gaat, bv. "/nl/home" of "/partner/dashboard". */
  homeHref: string;
};

/**
 * Foutscherm voor de error boundaries (`error.tsx`, `global-error.tsx`).
 * "Opnieuw proberen" rendert het stuk opnieuw; "Terug naar home" laadt de
 * pagina volledig, want na een fout kan de client-state stuk zijn.
 */
export function ErrorScreen({ error, reset, homeHref }: Props) {
  const { t } = useT();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center pt-safe pb-safe-nav">
      <EmptyState
        tone="error"
        icon={<CloudRain size={28} aria-hidden />}
        title={t("common.error_title")}
        description={t("common.error_body")}
      />
      <div className="flex flex-col gap-2 w-full max-w-xs px-8 -mt-6">
        <Button fullWidth icon={<RotateCcw size={18} aria-hidden />} onClick={reset}>
          {t("common.retry")}
        </Button>
        <Button
          variant="ghost"
          fullWidth
          icon={<Home size={18} aria-hidden />}
          onClick={() => window.location.assign(homeHref)}
        >
          {t("common.back_home")}
        </Button>
      </div>
    </div>
  );
}
