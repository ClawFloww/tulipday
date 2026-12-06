"use client";

// Live-banner voor de homepagina — verschijnt alleen tijdens het Bloemencorso (19–21 apr 2026)

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { isCorsoVisible } from "@/lib/corsoData";
import { useT } from "@/lib/i18n-context";

export function CorsoLiveBanner() {
  const router = useRouter();
  const { t, locale } = useT();
  const [photoCount, setPhotoCount] = useState<number | null>(null);

  // Haal actueel aantal foto's op
  useEffect(() => {
    if (!isCorsoVisible()) return;

    async function fetchCount() {
      const { count } = await supabase
        .from("corso_photos")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved")
        .eq("is_reported", false);
      if (count !== null) setPhotoCount(count);
    }

    fetchCount();

    // Luister naar nieuwe foto's voor live teller
    const channel = supabase
      .channel("corso_banner_count")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "corso_photos" },
        () => { setPhotoCount((c) => (c !== null ? c + 1 : 1)); },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (!isCorsoVisible()) return null;

  return (
    <div className="mx-4 mb-6">
      <button
        type="button"
        onClick={() => router.push(`/${locale}/corso`)}
        className="w-full px-5 py-4 rounded-2xl text-on-primary flex items-center justify-between gap-3 shadow-md tap-scale
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        style={{ background: "linear-gradient(135deg, var(--color-corso) 0%, color-mix(in srgb, var(--color-corso) 70%, white) 100%)" }}
      >
        <div className="text-left">
          {/* Live indicator */}
          <div className="flex items-center gap-1.5 mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-surface-2 opacity-70" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-surface-2" />
            </span>
            <span className="text-caption font-bold uppercase tracking-widest opacity-90">
              {t("corso.banner_live", { year: new Date().getFullYear() })}
            </span>
          </div>

          <p className="text-headline">{t("corso.banner_title")}</p>

          <p className="text-label font-medium opacity-90 mt-0.5">
            {photoCount !== null
              ? t(photoCount === 1 ? "corso.banner_count_one" : "corso.banner_count_other", { count: photoCount })
              : t("corso.banner_cta")}
          </p>
        </div>

        <ChevronRight size={20} className="flex-shrink-0 opacity-80" />
      </button>
    </div>
  );
}
