"use client";

// Masonry foto-feed met realtime updates, likes en meldingen

import { useState, useCallback } from "react";
import Image from "next/image";
import { ArrowUp, Camera, Heart, Flag, MoreHorizontal, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useT } from "@/lib/i18n-context";
import { tap } from "@/lib/haptics";
import { useCorsoPhotos, type CorsoPhoto } from "@/hooks/useCorsoPhotos";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { CorsoPhotoModal } from "./CorsoPhotoModal";

// ── Helpers ───────────────────────────────────────────────────────────────────

type T = (key: string, params?: Record<string, string | number>) => string;

function timeAgo(iso: string, t: T): string {
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60)   return t("corso.seconds_ago", { n: secs });
  if (secs < 3600) return t("corso.minutes_ago", { n: Math.floor(secs / 60) });
  return t("corso.hours_ago", { n: Math.floor(secs / 3600) });
}

// ── Foto-kaart ────────────────────────────────────────────────────────────────

function PhotoCard({
  photo, onLike, onReport, onOpen, liked,
}: {
  photo:    CorsoPhoto;
  onLike:   (id: string) => void;
  onReport: (id: string) => void;
  onOpen:   (photo: CorsoPhoto) => void;
  liked:    boolean;
}) {
  const { t } = useT();
  const [showMenu, setShowMenu] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl overflow-hidden shadow-card mb-2 bg-surface-2"
    >
      {/* Foto */}
      <button type="button" aria-label={t("corso.photo_alt")}
              className="relative w-full block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              onClick={() => onOpen(photo)}>
        <Image
          src={photo.image_url}
          alt={photo.caption ?? t("corso.photo_alt")}
          width={400}
          height={600}
          className="w-full h-auto object-cover"
          sizes="50vw"
        />
      </button>

      {/* Meta */}
      <div className="px-2.5 pt-1.5 pb-1">
        {photo.caption && (
          <p className="text-label font-medium mb-1.5 line-clamp-2 text-ink">
            {photo.caption}
          </p>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Like */}
            <button
              type="button"
              onClick={() => { if (!liked) { tap(); onLike(photo.id); } }}
              aria-label={t("corso.like")}
              aria-pressed={liked}
              className={`-ml-2 flex min-h-touch min-w-touch items-center justify-center gap-1 rounded-full px-2 text-label transition-transform active:scale-90
                          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                liked ? "text-corso" : "text-ink-3 hover:text-corso"
              }`}
            >
              <Heart size={14} className={liked ? "fill-corso" : ""} />
              {photo.likes > 0 && <span>{photo.likes}</span>}
            </button>

            <span className="text-caption text-ink-3">
              {timeAgo(photo.created_at, t)}
            </span>
          </div>

          {/* Drie stippen menu */}
          <div className="relative">
            <IconButton
              variant="ghost"
              onClick={() => setShowMenu((v) => !v)}
              aria-label={t("corso.more_options")}
              aria-expanded={showMenu}
              className="-mr-2 text-ink-3"
            >
              <MoreHorizontal size={16} />
            </IconButton>

            {showMenu && (
              <div
                className="absolute bottom-11 right-0 z-10 rounded-xl overflow-hidden shadow-lg border border-line bg-surface-2 min-w-[150px]"
              >
                <button
                  type="button"
                  onClick={() => { onReport(photo.id); setShowMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 min-h-touch text-label text-corso hover:bg-corso-light transition-colors"
                >
                  <Flag size={14} aria-hidden /> {t("corso.report_photo")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMenu(false)}
                  className="flex items-center gap-2 w-full px-3 min-h-touch text-label text-ink-2 hover:bg-surface-3 transition-colors"
                >
                  <X size={14} aria-hidden /> {t("common.cancel")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function SkeletonGrid() {
  const heights = [192, 144, 240, 160, 200, 112];
  return (
    <div className="px-4 flex gap-2">
      {[0, 1].map((col) => (
        <div key={col} className="flex-1">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="rounded-2xl skeleton-shimmer mb-2"
              style={{ height: heights[col * 3 + row] }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Hoofd-component ───────────────────────────────────────────────────────────

export function CorsoFeed() {
  const { t } = useT();
  const {
    photos, totalCount, isLoading, hasMore,
    newPhotoCount, loadMore, refreshWithNew,
    likePhoto, reportPhoto,
  } = useCorsoPhotos();

  // Bijgehouden likes in localStorage (geen account nodig)
  const [likedIds, setLikedIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("corso_liked");
      return new Set(stored ? (JSON.parse(stored) as string[]) : []);
    } catch { return new Set(); }
  });

  const [modalIndex, setModalIndex] = useState<number | null>(null);

  const handleLike = useCallback((id: string) => {
    if (likedIds.has(id)) return;
    const next = new Set(Array.from(likedIds).concat(id));
    setLikedIds(next);
    localStorage.setItem("corso_liked", JSON.stringify(Array.from(next)));
    likePhoto(id);
  }, [likedIds, likePhoto]);

  const handleReport = useCallback((id: string) => {
    reportPhoto(id);
  }, [reportPhoto]);

  const openModal = (photo: CorsoPhoto) => {
    const idx = photos.findIndex((p) => p.id === photo.id);
    if (idx >= 0) setModalIndex(idx);
  };

  // Verdeel foto's over 2 kolommen voor masonry-effect
  const col1 = photos.filter((_, i) => i % 2 === 0);
  const col2 = photos.filter((_, i) => i % 2 !== 0);

  return (
    <div className="pb-8">

      {/* Live teller banner */}
      <div className="px-4 pt-3 pb-2 flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-70 bg-corso" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-corso" />
        </span>
        <span className="text-label text-ink-2">
          {t(totalCount === 1 ? "corso.feed_count_one" : "corso.feed_count_other", { count: totalCount })}
        </span>
      </div>

      {/* Nieuwe foto's banner */}
      <AnimatePresence>
        {newPhotoCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-4 mb-3"
          >
            <Button size="sm" fullWidth onClick={refreshWithNew}
                    icon={<ArrowUp size={16} aria-hidden />}
                    className="!bg-corso hover:!bg-corso">
              {t(newPhotoCount === 1 ? "corso.new_photos_one" : "corso.new_photos_other", { count: newPhotoCount })}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lege state */}
      {!isLoading && photos.length === 0 && (
        <EmptyState icon={<Camera size={28} />} title={t("corso.empty_title")}
                    description={t("corso.empty_body")} />
      )}

      {/* Skeleton */}
      {isLoading && <SkeletonGrid />}

      {/* Masonry grid */}
      {!isLoading && photos.length > 0 && (
        <div className="px-4 flex gap-2">
          <div className="flex-1">
            {col1.map((photo) => (
              <PhotoCard
                key={photo.id}
                photo={photo}
                onLike={handleLike}
                onReport={handleReport}
                onOpen={openModal}
                liked={likedIds.has(photo.id)}
              />
            ))}
          </div>
          <div className="flex-1">
            {col2.map((photo) => (
              <PhotoCard
                key={photo.id}
                photo={photo}
                onLike={handleLike}
                onReport={handleReport}
                onOpen={openModal}
                liked={likedIds.has(photo.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Meer laden */}
      {!isLoading && hasMore && (
        <div className="px-4 pt-4">
          <Button variant="secondary" fullWidth onClick={loadMore}>
            {t("corso.load_more")}
          </Button>
        </div>
      )}

      {/* Volledig scherm modal */}
      {modalIndex !== null && (
        <CorsoPhotoModal
          photos={photos}
          initialIndex={modalIndex}
          onClose={() => setModalIndex(null)}
          onLike={handleLike}
          onReport={handleReport}
          likedIds={likedIds}
        />
      )}
    </div>
  );
}
