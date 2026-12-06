"use client";

// Volledig scherm foto-weergave met swipe-navigatie

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { X, Heart, Flag, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import { useT } from "@/lib/i18n-context";
import { tap } from "@/lib/haptics";
import { IconButton } from "@/components/ui/IconButton";
import type { CorsoPhoto } from "@/hooks/useCorsoPhotos";

interface Props {
  photos:       CorsoPhoto[];
  initialIndex: number;
  onClose:      () => void;
  onLike:       (id: string) => void;
  onReport:     (id: string) => void;
  likedIds:     Set<string>;
}

type T = (key: string, params?: Record<string, string | number>) => string;

function timeAgo(iso: string, t: T): string {
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60)   return t("corso.seconds_ago", { n: secs });
  if (secs < 3600) return t("corso.minutes_ago", { n: Math.floor(secs / 60) });
  return t("corso.hours_ago", { n: Math.floor(secs / 3600) });
}

export function CorsoPhotoModal({
  photos, initialIndex, onClose, onLike, onReport, likedIds,
}: Props) {
  const { t } = useT();
  const [index, setIndex] = useState(initialIndex);
  const photo   = photos[index];
  const canPrev = index > 0;
  const canNext = index < photos.length - 1;

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef  = useRef<HTMLButtonElement>(null);

  // Focus naar de sluitknop en terug bij sluiten; Escape sluit, Tab blijft binnen de viewer
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
      if (items.length === 0) return;
      const first = items[0];
      const last  = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  // Swipe links/rechts = volgende/vorige, swipe omlaag = sluiten
  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.velocity.y > 500 || info.offset.y > 160) { onClose(); return; }
    if ((info.velocity.x < -300 || info.offset.x < -80) && canNext) setIndex((i) => i + 1);
    if ((info.velocity.x > 300  || info.offset.x > 80)  && canPrev) setIndex((i) => i - 1);
  }

  if (!photo) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        ref={dialogRef}
        role="dialog"
        aria-modal
        aria-label={t("corso.photo_alt")}
        className="fixed inset-0 z-[70] flex flex-col bg-black/95 pt-safe pb-safe"
      >
        {/* Header: caption + sluiten */}
        <div className="flex items-start justify-between px-4 pt-4 pb-3 flex-shrink-0">
          <div className="flex-1 min-w-0 pr-3">
            {photo.caption && (
              <p className="text-white text-label line-clamp-2">
                {photo.caption}
              </p>
            )}
            <p className="text-white/70 text-caption mt-0.5">
              {photo.stop_naam && `${photo.stop_naam} · `}{timeAgo(photo.created_at, t)}
            </p>
          </div>
          <IconButton ref={closeRef} variant="overlay" onClick={onClose} aria-label={t("common.close")}>
            <X size={18} />
          </IconButton>
        </div>

        {/* Foto met swipe-detectie */}
        <motion.div
          drag
          dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
          dragElastic={0.15}
          onDragEnd={handleDragEnd}
          className="flex-1 flex items-center justify-center px-4 select-none cursor-grab active:cursor-grabbing"
        >
          <Image
            src={photo.image_url}
            alt={photo.caption ?? t("corso.photo_alt")}
            width={800}
            height={1000}
            className="w-full h-auto max-h-[70vh] object-contain rounded-xl"
            priority
            draggable={false}
          />
        </motion.div>

        {/* Pijl-navigatie (desktop / grote schermen) */}
        <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-3 pointer-events-none">
          {canPrev ? (
            <IconButton variant="overlay" onClick={() => setIndex((i) => i - 1)}
                        aria-label={t("corso.previous_photo")} className="pointer-events-auto">
              <ChevronLeft size={20} />
            </IconButton>
          ) : <div />}
          {canNext ? (
            <IconButton variant="overlay" onClick={() => setIndex((i) => i + 1)}
                        aria-label={t("corso.next_photo")} className="pointer-events-auto">
              <ChevronRight size={20} />
            </IconButton>
          ) : <div />}
        </div>

        {/* Acties onderaan */}
        <div className="flex items-center justify-between px-5 pb-6 pt-4 flex-shrink-0">
          <button
            type="button"
            onClick={() => { if (!likedIds.has(photo.id)) { tap(); onLike(photo.id); } }}
            aria-pressed={likedIds.has(photo.id)}
            className={`flex min-h-touch items-center gap-2 rounded-full px-2 text-label transition-transform active:scale-90
                        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              likedIds.has(photo.id) ? "text-corso" : "text-white/70 hover:text-white"
            }`}
          >
            <Heart size={22} className={likedIds.has(photo.id) ? "fill-current" : ""} />
            {photo.likes > 0 ? photo.likes : t("corso.like")}
          </button>

          <span className="text-white/70 text-caption font-mono">
            {index + 1} / {photos.length}
          </span>

          <button
            type="button"
            onClick={() => { onReport(photo.id); onClose(); }}
            className="flex min-h-touch items-center gap-2 rounded-full px-2 text-label text-white/70 hover:text-white transition-transform active:scale-90
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Flag size={18} /> {t("corso.report")}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
