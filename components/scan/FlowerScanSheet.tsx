"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Camera, ImageIcon, Navigation, RotateCcw, SearchX, WifiOff } from "lucide-react";
import { track } from "@/lib/analytics";
import { fetchBloomingFields, scanFlower } from "@/lib/flowerScan";
import { success as hapticSuccess } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { toast } from "@/components/ui/Toast";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { BloomingField, ScanOutcome, ScanResult } from "@/lib/flowerScan";

type Step =
  | { kind: "pick" }
  | { kind: "scanning" }
  | { kind: "result"; result: ScanResult; fields: BloomingField[] }
  | { kind: "failed"; reason: "none" | "invalid_image" | "offline" | "error" };

const FACT_COUNT = 3;

/** Huidige positie, alleen als de gebruiker al eerder toestemming gaf (geen nieuwe vraag). */
async function knownPosition(): Promise<{ lat: number; lng: number } | undefined> {
  try {
    const state = await navigator.permissions?.query({ name: "geolocation" });
    if (state?.state !== "granted") return undefined;
    return await new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(undefined),
        { maximumAge: 60_000, timeout: 5_000 },
      );
    });
  } catch {
    return undefined;
  }
}

export function FlowerScanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useT();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [preview, setPreview] = useState<string | null>(null);
  const lastFile = useRef<File | null>(null);
  // Elke scan krijgt een nummer; sluiten of een nieuwe scan maakt lopende scans ongeldig.
  const scanId = useRef(0);

  // Opnieuw beginnen bij openen en sluiten; voorbeeldfoto opruimen
  useEffect(() => {
    scanId.current += 1;
    setStep({ kind: "pick" });
    setPreview(null);
  }, [open]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function handleFile(file: File) {
    const id = ++scanId.current;
    const current = () => id === scanId.current;
    lastFile.current = file;
    setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    setStep({ kind: "scanning" });

    const outcome: ScanOutcome = await scanFlower(file, locale);
    if (!current()) return;
    if (!outcome.ok) {
      if (outcome.reason === "too_many_scans") {
        toast.info(t("scan.limit"));
        setStep({ kind: "pick" });
        return;
      }
      setStep({ kind: "failed", reason: outcome.reason });
      return;
    }

    const { result } = outcome;
    track("flower_scan", {
      result: !result.isFlower ? "none" : result.bulbKey ? "bulb" : "other",
      key: result.bulbKey,
      confidence: result.confidence,
    });
    if (!result.isFlower) {
      setStep({ kind: "failed", reason: "none" });
      return;
    }

    hapticSuccess();
    const fields = result.bulbKey
      ? await fetchBloomingFields(result.bulbKey, await knownPosition()).catch(() => [])
      : [];
    if (!current()) return;
    setStep({ kind: "result", result, fields });
  }

  function navigateTo(field: BloomingField) {
    const params = new URLSearchParams({
      dest: `${field.latitude},${field.longitude}`,
      name: field.title,
      mode: "bike",
      loc:  field.id,
    });
    onClose();
    router.push(`/${locale}/navigate?${params.toString()}`);
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={t("scan.title")} showClose>
      <div className="pt-2 pb-4 space-y-4">

        {step.kind === "pick" && (
          <>
            <p className="text-body text-ink-2">{t("scan.intro")}</p>
            <div className="grid grid-cols-2 gap-3">
              <PickButton icon={<Camera size={26} aria-hidden />} label={t("scan.pick_camera")} capture="environment" onFile={handleFile} />
              <PickButton icon={<ImageIcon size={26} aria-hidden />} label={t("scan.pick_gallery")} onFile={handleFile} />
            </div>
          </>
        )}

        {step.kind === "scanning" && (
          <div aria-busy="true" className="space-y-4">
            <Photo src={preview} />
            <p className="text-label text-ink-2" role="status">{t("scan.scanning")}</p>
            <Skeleton variant="text" lines={4} />
          </div>
        )}

        {step.kind === "result" && (
          <ResultView
            result={step.result}
            fields={step.fields}
            preview={preview}
            onNavigate={navigateTo}
            onAgain={() => setStep({ kind: "pick" })}
          />
        )}

        {step.kind === "failed" && (
          <>
            {preview && <Photo src={preview} />}
            <EmptyState
              icon={step.reason === "offline" ? <WifiOff size={28} aria-hidden /> : <SearchX size={28} aria-hidden />}
              title={t(step.reason === "none" ? "scan.none" : step.reason === "invalid_image" ? "scan.invalid_image" : "scan.error")}
              tone={step.reason === "none" ? "neutral" : "error"}
              actionLabel={step.reason === "offline" || step.reason === "error" ? t("common.retry") : t("scan.again")}
              onAction={() => {
                if ((step.reason === "offline" || step.reason === "error") && lastFile.current) {
                  void handleFile(lastFile.current);
                } else {
                  setStep({ kind: "pick" });
                }
              }}
            />
          </>
        )}
      </div>
    </BottomSheet>
  );
}

function ResultView({
  result, fields, preview, onNavigate, onAgain,
}: {
  result: ScanResult;
  fields: BloomingField[];
  preview: string | null;
  onNavigate: (field: BloomingField) => void;
  onAgain: () => void;
}) {
  const { t } = useT();
  const key = result.bulbKey;
  const name = key ? t(`flower.${key}`) : result.commonName;
  const latin = key ? t(`scan.bulb.${key}.latin`) : result.scientificName;
  const facts = key
    ? Array.from({ length: FACT_COUNT }, (_, i) => t(`scan.bulb.${key}.facts.${i}`))
    : result.facts;

  return (
    <div className="space-y-4">
      <Photo src={preview} />

      <div>
        <h3 className="text-title font-display text-ink">
          {result.confidence === "low" ? t("scan.looks_like", { name }) : name}
        </h3>
        {latin && <p className="text-label italic text-ink-3">{latin}</p>}
        <p className="mt-1 text-caption text-ink-2">{t(`scan.confidence.${result.confidence}`)}</p>
      </div>

      {facts.length > 0 && (
        <section className="rounded-2xl bg-surface-3 p-4">
          <h4 className="text-label font-semibold text-ink mb-2">{t("scan.did_you_know")}</h4>
          <ul className="space-y-2 list-disc pl-5 text-body text-ink">
            {facts.map((fact) => <li key={fact}>{fact}</li>)}
          </ul>
          {!key && <p className="mt-3 text-caption text-ink-3">{t("scan.ai_facts")}</p>}
        </section>
      )}

      {fields.length > 0 && (
        <section>
          <h4 className="text-label font-semibold text-ink mb-2">{t("scan.blooming_now")}</h4>
          <ul className="space-y-2">
            {fields.map((field) => (
              <li key={field.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-semibold text-ink">{field.title}</p>
                  <BloomBadge status={field.bloom_status} />
                </div>
                <Button size="sm" variant="secondary" icon={<Navigation size={16} aria-hidden />} onClick={() => onNavigate(field)}>
                  {t("scan.navigate")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Button variant="ghost" fullWidth icon={<RotateCcw size={16} aria-hidden />} onClick={onAgain}>
        {t("scan.again")}
      </Button>
    </div>
  );
}

function Photo({ src }: { src: string | null }) {
  if (!src) return <Skeleton className="aspect-[4/3] w-full rounded-2xl" />;
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-3">
      <Image src={src} alt="" fill unoptimized className="object-cover" />
    </div>
  );
}

function PickButton({
  icon, label, capture, onFile,
}: {
  icon: React.ReactNode;
  label: string;
  capture?: "environment";
  onFile: (f: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="flex min-h-touch flex-col items-center justify-center gap-3 py-8 rounded-2xl text-primary
                 bg-surface-3 border-2 border-dashed border-line-strong
                 hover:border-primary hover:bg-primary-subtle active:scale-[0.98] transition-[transform,background-color,border-color] duration-fast
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {icon}
      <span className="text-body font-semibold text-ink">{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={capture}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </button>
  );
}
