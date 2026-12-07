"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Capacitor } from "@capacitor/core";
import { Camera, ImageIcon, MapPin, Navigation, RotateCcw, SearchX, Share2, Sparkles, WifiOff } from "lucide-react";
import { track } from "@/lib/analytics";
import { BLOOM_STATUSES, BLOOM_TONE, isBloomSeason, reportBloom } from "@/lib/bloomStatus";
import { fetchFinds, milestoneReached, recordFind, saveFindPhoto, summarize } from "@/lib/flowerFinds";
import { BULB_KEYS, fetchBloomingFields, nearestField, scanFlower } from "@/lib/flowerScan";
import { success as hapticSuccess } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { drawShareCard, shareOrDownload } from "@/lib/shareCard";
import { toast } from "@/components/ui/Toast";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { BloomingField, NearField, ScanOutcome, ScanResult } from "@/lib/flowerScan";
import type { BloomStatus } from "@/lib/types";

type Step =
  | { kind: "pick" }
  | { kind: "scanning" }
  | {
      kind: "result";
      result: ScanResult;
      fields: BloomingField[];
      /** Bloemenveld binnen 200 m, als bekend. */
      near: NearField | null;
      /** Of we de positie kennen (anders: knop "Sta je bij een veld?"). */
      located: boolean;
      reported: boolean;
    }
  | { kind: "failed"; reason: "none" | "invalid_image" | "offline" | "error" };

type Collected = { count: number; isNew: boolean };
type Pos = { lat: number; lng: number };

const FACT_COUNT = 3;
const BRAND = "TulipDay";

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

/** Vraagt de positie (mag om toestemming vragen); undefined als het niet lukt. */
function askPosition(): Promise<Pos | undefined> {
  return new Promise((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(undefined),
        { maximumAge: 60_000, timeout: 10_000 },
      );
    } catch {
      resolve(undefined);
    }
  });
}

/** Naam en Latijnse naam zoals getoond: eigen teksten bij een bollenbloem. */
function displayNames(result: ScanResult, t: (key: string) => string) {
  const key = result.bulbKey;
  return {
    name: key ? t(`flower.${key}`) : result.commonName,
    latin: key ? t(`scan.bulb.${key}.latin`) : result.scientificName,
  };
}

export function FlowerScanSheet({ open, onClose, onCollected }: {
  open: boolean;
  onClose: () => void;
  /** Na het opslaan van een vondst in Mijn bloemen (ook als de sheet al dicht is). */
  onCollected?: () => void;
}) {
  const { t, locale } = useT();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [preview, setPreview] = useState<string | null>(null);
  const [collected, setCollected] = useState<Collected | null>(null);
  const [sharing, setSharing] = useState(false);
  const lastFile = useRef<File | null>(null);
  // Elke scan krijgt een nummer; sluiten of een nieuwe scan maakt lopende scans ongeldig.
  const scanId = useRef(0);
  // Deelkaart wordt vooraf getekend: het deelmenu moet direct na de tik open.
  const card = useRef<Promise<Blob | null> | null>(null);

  // Opnieuw beginnen bij openen en sluiten; voorbeeldfoto opruimen
  useEffect(() => {
    scanId.current += 1;
    setStep({ kind: "pick" });
    setPreview(null);
    setCollected(null);
    card.current = null;
  }, [open]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function handleFile(file: File) {
    const id = ++scanId.current;
    const current = () => id === scanId.current;
    lastFile.current = file;
    setCollected(null);
    card.current = null;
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
    const pos = await knownPosition();
    const [fields, near] = await Promise.all([
      result.bulbKey ? fetchBloomingFields(result.bulbKey, pos).catch(() => []) : Promise.resolve([]),
      pos ? nearestField(pos).catch(() => null) : Promise.resolve(null),
    ]);
    if (!current()) return;
    setStep({ kind: "result", result, fields, near, located: pos !== undefined, reported: false });
    card.current = prepareCard(result, near, file);
    void addToCollection(result, near, file, current);
  }

  /** Mijn bloemen: opslaan, teller tonen, mijlpaal vieren. Fouten blijven stil. */
  async function addToCollection(result: ScanResult, near: NearField | null, file: File, current: () => boolean) {
    const finds = await fetchFinds();
    if (!(await recordFind(result, near?.id ?? null))) return;
    const key = result.bulbKey;
    if (key) void saveFindPhoto(key, file);
    onCollected?.();
    // Verzameling niet te laden: wel opgeslagen, maar geen (mogelijk verkeerde) teller of mijlpaal
    if (!finds || !current()) return;
    const before = summarize(finds);
    const isNew = key !== null && !before.bulbs[key];
    const count = before.count + (isNew ? 1 : 0);
    setCollected({ count, isNew });
    const milestone = milestoneReached(before.count, count);
    if (milestone) {
      toast.success(t(`scan.milestone_${milestone}`));
      hapticSuccess();
    }
  }

  async function handleLocate() {
    const id = scanId.current;
    const pos = await askPosition();
    const near = pos ? await nearestField(pos).catch(() => null) : null;
    if (id !== scanId.current) return;
    setStep((s) => (s.kind === "result" ? { ...s, near, located: true } : s));
    if (!near) toast.info(t("scan.report_none"));
  }

  async function handleReport(field: NearField, status: BloomStatus) {
    const outcome = await reportBloom(field.id, status);
    if (outcome === "ok") {
      toast.success(t("navigation.bloom_thanks"));
      hapticSuccess();
      setStep((s) => (s.kind === "result" ? { ...s, reported: true } : s));
    } else {
      const key = { too_often: "bloom_too_often", off_season: "bloom_off_season", error: "bloom_failed" }[outcome];
      toast.error(t(`navigation.${key}`));
    }
  }

  function prepareCard(result: ScanResult, near: NearField | null, file: File): Promise<Blob | null> {
    const { name, latin } = displayNames(result, t);
    const date = new Date().toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
    return drawShareCard(file, { name, latin, place: near?.title ?? null, date, brand: BRAND }).catch(() => null);
  }

  async function handleShare(result: ScanResult) {
    if (sharing) return;
    setSharing(true);
    try {
      const blob = await card.current;
      if (!blob) {
        toast.error(t("scan.share_error"));
        return;
      }
      const { name } = displayNames(result, t);
      const slug = (result.bulbKey ?? "bloem").replace(/[^a-z0-9]+/gi, "-");
      const outcome = await shareOrDownload(blob, `tulipday-${slug}.jpg`, name,
        { allowDownload: !Capacitor.isNativePlatform() });
      if (outcome === "downloaded") toast.success(t("scan.share_downloaded"));
      if (outcome === "unsupported") toast.info(t("scan.share_unavailable"));
      if (outcome === "shared" || outcome === "downloaded") track("flower_scan", { result: "share", key: result.bulbKey });
    } finally {
      setSharing(false);
    }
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
            collected={collected}
            report={
              isBloomSeason() && step.result.bulbKey && !step.reported && (step.near || !step.located)
                ? { near: step.near, onLocate: handleLocate, onReport: handleReport }
                : null
            }
            sharing={sharing}
            onShare={() => handleShare(step.result)}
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

type ReportProps = {
  near: NearField | null;
  onLocate: () => void;
  onReport: (field: NearField, status: BloomStatus) => void;
};

function ResultView({
  result, fields, preview, collected, report, sharing, onShare, onNavigate, onAgain,
}: {
  result: ScanResult;
  fields: BloomingField[];
  preview: string | null;
  collected: Collected | null;
  report: ReportProps | null;
  sharing: boolean;
  onShare: () => void;
  onNavigate: (field: BloomingField) => void;
  onAgain: () => void;
}) {
  const { t } = useT();
  const key = result.bulbKey;
  const { name, latin } = displayNames(result, t);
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

      {collected && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-primary-subtle px-4 py-3 text-label font-semibold text-primary">
          <Sparkles size={16} aria-hidden />
          {t(collected.isNew ? "scan.collection_new" : "scan.collection_added",
             { count: collected.count, total: BULB_KEYS.length })}
        </p>
      )}

      {report && <BloomReport {...report} />}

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

      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" fullWidth icon={<Share2 size={16} aria-hidden />} loading={sharing} onClick={onShare}>
          {t("scan.share")}
        </Button>
        <Button variant="ghost" fullWidth icon={<RotateCcw size={16} aria-hidden />} onClick={onAgain}>
          {t("scan.again")}
        </Button>
      </div>
    </div>
  );
}

function BloomReport({ near, onLocate, onReport }: ReportProps) {
  const { t } = useT();
  if (!near) {
    return (
      <Button variant="secondary" fullWidth icon={<MapPin size={16} aria-hidden />} onClick={onLocate}>
        {t("scan.report_near")}
      </Button>
    );
  }
  return (
    <section className="rounded-2xl border border-line bg-surface-2 p-4">
      <h4 className="text-label font-semibold text-ink mb-3">{t("scan.report_title", { field: near.title })}</h4>
      <div className="grid grid-cols-2 gap-2">
        {BLOOM_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => onReport(near, status)}
            className="flex min-h-touch items-center gap-2 rounded-xl bg-surface-3 px-3 py-2 text-left text-label text-ink
                       active:scale-[0.98] transition-transform duration-fast
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className={`h-3 w-3 flex-shrink-0 rounded-full ${BLOOM_TONE[status].dot}`} aria-hidden />
            {t(`bloom.${status}`)}
          </button>
        ))}
      </div>
    </section>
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
