"use client";

import { useState, useEffect, useCallback } from "react";
import { Camera, ChevronLeft, ChevronRight, Flag, Flower2 } from "lucide-react";
import { success } from "@/lib/haptics";
import { supabase } from "@/lib/supabase";
import { LocationPhoto } from "@/lib/types";
import { getOrCreateSessionId } from "@/lib/session";
import { useT } from "@/lib/i18n-context";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";

interface Props {
  locationId: string;
  pendingPhotos?: PendingPhoto[];
}

export interface PendingPhoto {
  id: string;
  previewUrl: string;
}

const MAX_PHOTOS = 10;

// Zelfde lijst als in report_location_photo (migratie 20261205000011)
const REPORT_REASONS = ["inappropriate", "privacy", "copyright", "wrong_place"] as const;
type ReportReason = typeof REPORT_REASONS[number];

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
}

function PhotoSkeleton() {
  return (
    <Skeleton className="w-full aspect-[4/3] rounded-2xl" />
  );
}

export default function LocationPhotoGallery({ locationId, pendingPhotos = [] }: Props) {
  const { t } = useT();
  const [photos, setPhotos] = useState<LocationPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [reporting, setReporting] = useState(false);

  const sessionId = typeof window !== "undefined" ? getOrCreateSessionId() : "";

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("location_photos")
      .select("*")
      .eq("location_id", locationId)
      .eq("status", "approved")
      .order("uploaded_at", { ascending: false })
      .limit(MAX_PHOTOS);
    setPhotos(data ?? []);
    setLoading(false);
  }, [locationId]);

  useEffect(() => { load(); }, [load]);

  // Voeg optimistische pending foto's samen met goedgekeurde
  const optimisticPhotos: LocationPhoto[] = pendingPhotos.map((p) => ({
    id: p.id,
    location_id: locationId,
    session_id: sessionId,
    storage_path: "",
    public_url: p.previewUrl,
    caption: null,
    status: "pending",
    bloom_confirmed: false,
    rejection_reason: null,
    uploaded_at: new Date().toISOString(),
    approved_at: null,
    approved_by: null,
    is_reported: false,
    report_reason: null,
  }));

  const allPhotos = [...optimisticPhotos, ...photos];

  function prev() { setActiveIdx((i) => Math.max(0, i - 1)); }
  function next() { setActiveIdx((i) => Math.min(allPhotos.length - 1, i + 1)); }

  // Melden verbergt de foto meteen voor iedereen, tot de beheerder hem bekeken heeft
  async function submitReport(id: string) {
    if (!reason) return;
    setReporting(true);
    const { error } = await supabase.rpc("report_location_photo", { p_id: id, p_reason: reason });
    setReporting(false);
    if (error) { toast.error(t("photos.report_error")); return; }
    success();
    toast.success(t("photos.report_done"));
    setReportOpen(false);
    setReason(null);
    setPhotos((list) => list.filter((p) => p.id !== id));
    setActiveIdx(0);
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <SectionTitle t={t} />
        <PhotoSkeleton />
      </div>
    );
  }

  if (allPhotos.length === 0) {
    return (
      <div className="space-y-3">
        <SectionTitle t={t} />
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-8 rounded-2xl text-center bg-surface-3">
          <Camera size={28} className="text-ink-3" aria-hidden />
          <p className="text-headline text-ink">{t("photos.empty_title")}</p>
          <p className="text-label font-medium max-w-[240px] text-ink-2">{t("photos.empty_body")}</p>
        </div>
      </div>
    );
  }

  const current = allPhotos[activeIdx];
  const imageUrl = current.public_url ?? "";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle t={t} />
        <span className="text-caption font-mono text-ink-3">
          {activeIdx + 1} / {allPhotos.length}
        </span>
      </div>

      {/* Swipe stack */}
      <div className="relative">
        <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden select-none bg-surface-3" >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={current.id}
            src={imageUrl}
            alt={current.caption ?? t("photos.photo_n", { n: activeIdx + 1 })}
            className="w-full h-full object-cover"
          />

          {/* Overlay badges */}
          <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
            {current.status === "pending" && (
              <Badge color="amber" label={t("photos.pending_label")} />
            )}
            {current.status === "approved" && isToday(current.uploaded_at) && (
              <Badge color="green" label={t("photos.badge_today")} />
            )}
            {current.bloom_confirmed && (
              <Badge color="tulip" label={t("photos.badge_bloom")} />
            )}
          </div>

          {current.status === "approved" && (
            <IconButton
              variant="overlay"
              aria-label={t("photos.report")}
              onClick={() => setReportOpen(true)}
              className="absolute top-2 right-2"
            >
              <Flag size={16} />
            </IconButton>
          )}

          {/* Nav buttons */}
          {activeIdx > 0 && (
            <IconButton variant="overlay" onClick={prev} aria-label={t("photos.prev_photo")}
                        className="absolute left-2 top-1/2 -translate-y-1/2">
              <ChevronLeft size={18} />
            </IconButton>
          )}
          {activeIdx < allPhotos.length - 1 && (
            <IconButton variant="overlay" onClick={next} aria-label={t("photos.next_photo")}
                        className="absolute right-2 top-1/2 -translate-y-1/2">
              <ChevronRight size={18} />
            </IconButton>
          )}
        </div>

        {/* Caption */}
        {current.caption && (
          <p className="mt-2 text-body italic px-1 text-ink-2">
            &ldquo;{current.caption}&rdquo;
          </p>
        )}
      </div>

      {/* Thumbnail strip */}
      {allPhotos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {allPhotos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveIdx(i)}
              aria-label={t("photos.photo_n", { n: i + 1 })}
              aria-current={i === activeIdx || undefined}
              className={`flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-[transform,opacity]
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
                ${i === activeIdx ? "border-primary scale-105" : "border-transparent opacity-60 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.public_url ?? ""}
                alt=""
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <BottomSheet open={reportOpen} onClose={() => setReportOpen(false)} title={t("photos.report_title")} showClose>
        <div className="space-y-4">
          <p className="text-body text-ink-2">{t("photos.report_body")}</p>
          <div className="flex flex-wrap gap-2">
            {REPORT_REASONS.map((r) => (
              <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>
                {t(`photos.report_reason_${r}`)}
              </Chip>
            ))}
          </div>
          <Button
            fullWidth
            disabled={!reason}
            loading={reporting}
            onClick={() => submitReport(current.id)}
          >
            {t("photos.report_submit")}
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
}

function SectionTitle({ t }: { t: (k: string) => string }) {
  return (
    <h2 className="flex items-center gap-2 text-headline text-ink">
      <Flower2 size={16} className="text-primary" aria-hidden />
      {t("photos.gallery_title")}
    </h2>
  );
}

function Badge({ color, label }: { color: "amber" | "green" | "tulip"; label: string }) {
  const cls = {
    // Volle kleur: CSS-variabelen ondersteunen geen /opacity-modifier
    amber: "bg-warning text-on-primary",
    green: "bg-success text-on-primary",
    tulip: "bg-primary text-on-primary",
  }[color];
  return (
    <span className={`text-caption font-bold px-2 py-0.5 rounded-full shadow-sm ${cls}`}>
      {label}
    </span>
  );
}
