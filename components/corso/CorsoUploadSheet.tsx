"use client";

// Bottom-sheet voor het uploaden van corso-foto's
// Stap 1 — Bron kiezen  |  Stap 2 — Preview + bijschrift  |  Stap 3 — Voortgang / resultaat

import { useRef, useState } from "react";
import Image from "next/image";
import { X, Camera, ImageIcon, CheckCircle, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import { useCorsoUpload } from "@/hooks/useCorsoUpload";
import { useT } from "@/lib/i18n-context";
import { success, warning } from "@/lib/haptics";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";

const STOPS = ["Noordwijk", "Sassenheim", "Lisse", "Hillegom", "Haarlem"];

interface Props {
  open:       boolean;
  onClose:    () => void;
  onUploaded: () => void;
}

type Step = "source" | "preview" | "uploading" | "done" | "error";

// Corso heeft een eigen event-kleur; knoppen krijgen die i.p.v. het merkrood
const CORSO_BUTTON = "!bg-corso hover:!bg-corso";

export function CorsoUploadSheet({ open, onClose, onUploaded }: Props) {
  const { t } = useT();
  const { upload, progress, isUploading, error } = useCorsoUpload();

  const [step,     setStep]     = useState<Step>("source");
  const [preview,  setPreview]  = useState<string | null>(null);
  const [file,     setFile]     = useState<File | null>(null);
  const [caption,  setCaption]  = useState("");
  const [location, setLocation] = useState<string | null>(null);

  const cameraRef  = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // ── Bestand gekozen (camera of galerij) ──────────────────────────────────
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStep("preview");
  }

  // ── Upload starten ────────────────────────────────────────────────────────
  async function handleUpload() {
    if (!file) return;
    setStep("uploading");
    const ok = await upload({ file, caption: caption || undefined, location: location ?? undefined });
    setStep(ok ? "done" : "error");
    if (ok) {
      success();
      setTimeout(() => {
        onUploaded();
        onClose();
      }, 1800);
    } else {
      warning();
    }
  }

  // ── Sluiten ───────────────────────────────────────────────────────────────
  function handleClose() {
    if (isUploading) return;       // niet sluiten tijdens upload
    if (preview) URL.revokeObjectURL(preview);
    onClose();
  }

  return (
    <BottomSheet open={open} onClose={handleClose} title={t("corso_upload.title")} showClose={!isUploading}>
      <div>
        {/* ── Stap 1: Bron kiezen ── */}
        {step === "source" && (
          <div className="pb-2">
            <p className="text-body text-ink-2 mb-5">{t("corso_upload.share_intro")}</p>
            <div className="flex gap-3">
              {[
                { ref: cameraRef,  Icon: Camera,    label: t("photos.pick_camera")  },
                { ref: galleryRef, Icon: ImageIcon, label: t("photos.pick_gallery") },
              ].map(({ ref, Icon, label }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => ref.current?.click()}
                  className="flex-1 flex flex-col items-center justify-center gap-3 py-8 rounded-2xl border-2 border-dashed border-line-strong
                             active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Icon size={32} className="text-corso" aria-hidden />
                  <span className="text-label text-ink">{label}</span>
                </button>
              ))}
            </div>

            {/* Verborgen inputs */}
            <input ref={cameraRef}  type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
            <input ref={galleryRef} type="file" accept="image/*"                       className="hidden" onChange={handleFileChange} />
          </div>
        )}

        {/* ── Stap 2: Preview + bijschrift + locatie ── */}
        {step === "preview" && preview && (
          <div className="pb-2">
            {/* Preview */}
            <div className="relative rounded-2xl overflow-hidden mb-4 bg-surface-3">
              <Image
                src={preview}
                alt={t("corso.photo_alt")}
                width={400}
                height={300}
                className="w-full max-h-56 object-contain"
              />
              <IconButton
                variant="overlay"
                onClick={() => { setStep("source"); setPreview(null); setFile(null); }}
                aria-label={t("common.close")}
                className="absolute top-2 right-2"
              >
                <X size={16} />
              </IconButton>
            </div>

            {/* Bijschrift */}
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t("corso_upload.caption_placeholder")}
              aria-label={t("corso_upload.caption_placeholder")}
              maxLength={120}
              rows={2}
              className="w-full text-body text-ink px-3 py-2.5 rounded-xl border border-line bg-surface-3 resize-none
                         focus:outline-none focus:ring-2 focus:ring-corso mb-3"
            />

            {/* Locatie-chips */}
            <p className="text-label text-ink-3 mb-2">{t("corso_upload.where_are_you")}</p>
            <div className="flex flex-wrap gap-2 mb-5">
              {STOPS.map((stop) => (
                <Chip
                  key={stop}
                  selected={location === stop}
                  onClick={() => setLocation(location === stop ? null : stop)}
                  className={location === stop ? "!bg-corso" : ""}
                >
                  {stop}
                </Chip>
              ))}
            </div>

            <Button fullWidth size="lg" onClick={handleUpload} className={CORSO_BUTTON}>
              {t("corso_upload.share_photo")}
            </Button>
          </div>
        )}

        {/* ── Stap 3: Uploaden ── */}
        {step === "uploading" && (
          <div className="pb-4 flex flex-col items-center gap-4">
            <div className="w-full h-2 rounded-full overflow-hidden bg-surface-3"
                 role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
              <motion.div
                className="h-full rounded-full bg-corso"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
            <p className="text-label text-ink-2" role="status">
              {progress < 40 ? t("corso_upload.compressing")
               : progress < 85 ? t("photos.uploading")
               : progress < 100 ? t("corso_upload.saving")
               : t("corso_upload.almost_done")}
            </p>
          </div>
        )}

        {/* ── Succes ── */}
        {step === "done" && (
          <div className="pb-4 flex flex-col items-center gap-3 text-center" role="status">
            <CheckCircle size={44} className="text-success" aria-hidden />
            <p className="text-headline text-ink">{t("corso_upload.shared")}</p>
            <p className="text-body text-ink-2">{t("corso_upload.shared_sub")}</p>
          </div>
        )}

        {/* ── Fout ── */}
        {step === "error" && (
          <div className="pb-2 flex flex-col items-center gap-3 text-center" role="alert">
            <AlertCircle size={44} className="text-warning" aria-hidden />
            <p className="text-headline text-ink">{t("corso_upload.upload_failed")}</p>
            {error && <p className="text-body text-ink-2 mb-2">{error}</p>}
            <Button onClick={() => setStep("preview")} className={CORSO_BUTTON}>
              {t("common.retry")}
            </Button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
