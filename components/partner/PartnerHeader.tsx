"use client";

// Kop van het Partner Portal: TulipDay-logo, label en (op het dashboard) een
// uitlogknop. Niet sticky — de pagina's zijn kort genoeg om mee te scrollen.

import Image from "next/image";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { partnerSignOut } from "@/lib/partner/auth";
import { IconButton } from "@/components/ui/IconButton";

export function PartnerHeader({ showLogout = true }: { showLogout?: boolean }) {
  const router = useRouter();
  const { t } = useT();

  async function handleLogout() {
    await partnerSignOut();
    router.replace("/partner/login");
  }

  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-safe border-b border-line bg-surface">
      <div className="flex items-center gap-2 py-2">
        {/* logo.png heeft veel transparante rand: toon alleen het beeldmerk + woordmerk */}
        <div className="relative h-[40px] w-[129px] overflow-hidden">
          <Image src="/logo.png" alt="TulipDay" width={234} height={156} priority
                 className="pointer-events-none absolute left-[-48px] top-[-55px] w-[234px] max-w-none h-auto" />
        </div>
        <span className="text-label text-ink-2 border-l border-line pl-2">{t("partner_portal.title")}</span>
      </div>
      {showLogout && (
        <IconButton variant="ghost" aria-label={t("partner_portal.logout")} onClick={handleLogout}>
          <LogOut size={18} />
        </IconButton>
      )}
    </header>
  );
}
