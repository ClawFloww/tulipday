"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Map, ImageIcon, Plus } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { IconButton }       from "@/components/ui/IconButton";
import { CorsoRouteMap }    from "@/components/corso/CorsoRouteMap";
import { CorsoArchive }     from "@/components/corso/CorsoArchive";
import { CorsoFeed }        from "@/components/corso/CorsoFeed";
import { CorsoUploadSheet } from "@/components/corso/CorsoUploadSheet";

type Tab = "route" | "feed";

export default function CorsoPage() {
  const router = useRouter();
  const { t } = useT();
  const [tab,          setTab]          = useState<Tab>("feed");
  const [showUpload,   setShowUpload]   = useState(false);

  return (
    <div className="min-h-screen bg-surface pb-safe-nav">

      {/* Header */}
      <div className="px-4 pt-safe pb-0 sticky top-0 z-20 bg-surface-2 border-b border-line">
        <div className="flex items-center gap-2 pt-3 mb-3">
          <IconButton variant="ghost" onClick={() => router.back()} aria-label={t("common.back")} className="-ml-2 text-ink-3">
            <ArrowLeft size={20} />
          </IconButton>
          <div>
            <h1 className="text-title text-ink">{t("corso.title")}</h1>
            <p className="text-caption text-ink-3">{t("corso.subtitle")}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex" role="tablist">
          {([
            { id: "feed",  icon: <ImageIcon size={15} />, label: t("corso.tab_feed")  },
            { id: "route", icon: <Map       size={15} />, label: t("corso.tab_route") },
          ] as { id: Tab; icon: React.ReactNode; label: string }[]).map((tab_) => (
            <button
              key={tab_.id}
              type="button"
              role="tab"
              aria-selected={tab === tab_.id}
              onClick={() => setTab(tab_.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 min-h-touch text-label border-b-2 transition-colors
                          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                tab === tab_.id ? "border-corso text-corso" : "border-transparent text-ink-3"
              }`}
            >
              {tab_.icon}
              {tab_.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {tab === "route" && <CorsoRouteMap />}
      {tab === "feed"  && (
        <>
          <CorsoArchive />
          <CorsoFeed />
        </>
      )}

      {/* Upload FAB — alleen zichtbaar op feed tab */}
      {tab === "feed" && (
        <IconButton
          variant="primary"
          onClick={() => setShowUpload(true)}
          aria-label={t("corso_upload.title")}
          className="fixed bottom-above-nav right-4 z-30 !h-14 !w-14 !bg-corso shadow-xl"
        >
          <Plus size={26} strokeWidth={2.5} />
        </IconButton>
      )}

      {/* Upload sheet */}
      {showUpload && (
        <CorsoUploadSheet
          open
          onClose={() => setShowUpload(false)}
          onUploaded={() => setShowUpload(false)}
        />
      )}
    </div>
  );
}
