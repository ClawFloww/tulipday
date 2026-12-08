"use client";

// 5-stappen plannerflow — animateert door vragen heen
// Slaat profiel op in localStorage en redirect naar /plan/results

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Users, UserRound, Baby, Smile, Clock, Bike, Car, Footprints, Flower2, Camera, Landmark, UtensilsCrossed, Trees, Gauge, ChevronRight, Bookmark, Check, Accessibility, Dog, Euro } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { tap } from "@/lib/haptics";
import { PLANNER_PROFILE_KEY, PLANNER_RESULT_KEY } from "@/lib/planner/types";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import type { GroupType, TimeBudget, Transport, Vibe, Pace, Need, PlannerProfile } from "@/lib/planner/types";

// ── Stap-definitie ────────────────────────────────────────────────────────────

interface Option<T> {
  value: T;
  label: string;
  sub?:  string;
  icon:  React.ReactNode;
}

interface OptionDef<T> {
  value:    T;
  labelKey: string;
  subKey:   string;
  icon:     React.ReactNode;
}

const GROUP_DEFS: OptionDef<GroupType>[] = [
  { value: "solo",    labelKey: "planner.group.solo",    subKey: "planner.group.solo_sub",    icon: <UserRound size={26} /> },
  { value: "couple",  labelKey: "planner.group.couple",  subKey: "planner.group.couple_sub",  icon: <Smile     size={26} /> },
  { value: "family",  labelKey: "planner.group.family",  subKey: "planner.group.family_sub",  icon: <Baby      size={26} /> },
  { value: "friends", labelKey: "planner.group.friends", subKey: "planner.group.friends_sub", icon: <Users     size={26} /> },
];

const TIME_DEFS: OptionDef<TimeBudget>[] = [
  { value: "2h",   labelKey: "planner.time.short", subKey: "planner.time.short_sub", icon: <Clock size={26} /> },
  { value: "half", labelKey: "planner.time.half",  subKey: "planner.time.half_sub",  icon: <Clock size={26} /> },
  { value: "full", labelKey: "planner.time.full",  subKey: "planner.time.full_sub",  icon: <Clock size={26} /> },
];

const TRANSPORT_DEFS: OptionDef<Transport>[] = [
  { value: "walking", labelKey: "planner.transport.walking", subKey: "planner.transport.walking_sub", icon: <Footprints size={26} /> },
  { value: "cycling", labelKey: "planner.transport.cycling", subKey: "planner.transport.cycling_sub", icon: <Bike       size={26} /> },
  { value: "car",     labelKey: "planner.transport.car",     subKey: "planner.transport.car_sub",     icon: <Car        size={26} /> },
];

const VIBE_DEFS: OptionDef<Vibe>[] = [
  { value: "bloemen",    labelKey: "planner.vibe.flowers",     subKey: "planner.vibe.flowers_sub",     icon: <Flower2          size={24} /> },
  { value: "fotografie", labelKey: "planner.vibe.photography", subKey: "planner.vibe.photography_sub", icon: <Camera           size={24} /> },
  { value: "cultuur",    labelKey: "planner.vibe.culture",     subKey: "planner.vibe.culture_sub",     icon: <Landmark         size={24} /> },
  { value: "eten",       labelKey: "planner.vibe.food",        subKey: "planner.vibe.food_sub",        icon: <UtensilsCrossed  size={24} /> },
  { value: "natuur",     labelKey: "planner.vibe.nature",      subKey: "planner.vibe.nature_sub",      icon: <Trees            size={24} /> },
];

const PACE_DEFS: OptionDef<Pace>[] = [
  { value: "relaxed", labelKey: "planner.pace.relaxed", subKey: "planner.pace.relaxed_sub", icon: <Gauge size={26} /> },
  { value: "normal",  labelKey: "planner.pace.normal",  subKey: "planner.pace.normal_sub",  icon: <Gauge size={26} /> },
  { value: "active",  labelKey: "planner.pace.active",  subKey: "planner.pace.active_sub",  icon: <Gauge size={26} /> },
];

// "Houd rekening met" onder stap 1; meerdere tegelijk
const NEED_DEFS: { value: Need; labelKey: string; icon: React.ReactNode }[] = [
  { value: "kids",       labelKey: "planner.need.kids",       icon: <Baby          size={16} aria-hidden /> },
  { value: "accessible", labelKey: "planner.need.accessible", icon: <Accessibility size={16} aria-hidden /> },
  { value: "dog",        labelKey: "planner.need.dog",        icon: <Dog           size={16} aria-hidden /> },
  { value: "free",       labelKey: "planner.need.free",       icon: <Euro          size={16} aria-hidden /> },
];

function defsToOptions<T>(defs: OptionDef<T>[], t: (k: string) => string): Option<T>[] {
  return defs.map(d => ({ value: d.value, label: t(d.labelKey), sub: t(d.subKey), icon: d.icon }));
}

// ── Animate-varianten ────────────────────────────────────────────────────────

const slideVariants = {
  enter: (dir: number) => ({ x: dir * 60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (dir: number) => ({ x: dir * -60, opacity: 0 }),
};

// ── Herbruikbare stap-layout ──────────────────────────────────────────────────

function StepCard<T>({
  title,
  sub,
  options,
  selected,
  multi,
  onSelect,
  onNext,
  onBack,
  step,
  total,
  nextLabel,
  nextDisabled,
  footer,
}: {
  title:        string;
  sub?:         string;
  options:      Option<T>[];
  selected:     T | T[];
  multi?:       boolean;
  onSelect:     (v: T) => void;
  onNext:       () => void;
  onBack?:      () => void;
  step:         number;
  total:        number;
  nextLabel?:   string;
  nextDisabled?: boolean;
  /** Extra inhoud onder de opties (bijv. de wensen in stap 1) */
  footer?:      React.ReactNode;
}) {
  const { t } = useT();
  const displayNextLabel = nextLabel ?? t("common.next");
  function isSelected(v: T): boolean {
    return multi
      ? (selected as T[]).includes(v)
      : selected === v;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Progress dots */}
      <div className="flex items-center gap-1.5 mb-6">
        {Array.from({ length: total }).map((_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-full transition-[flex-grow,background-color] duration-slow ${
              i === step ? "flex-[2]" : "flex-1"} ${i <= step ? "bg-primary" : "bg-line"}`}
          />
        ))}
      </div>

      {/* Vraag */}
      <div className="mb-6">
        <h2 className="text-title text-ink">
          {title}
        </h2>
        {sub && (
          <p className="text-body mt-1 text-ink-2">
            {sub}
          </p>
        )}
      </div>

      {/* Opties */}
      <div className={`flex flex-col gap-2.5 flex-1 overflow-y-auto pb-2 ${multi ? "" : ""}`}>
        {options.map((opt) => {
          const active = isSelected(opt.value);
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => { tap(); onSelect(opt.value); }}
              aria-pressed={active}
              className={`flex items-center gap-4 px-5 py-4 min-h-touch rounded-2xl text-left border-2 transition-[transform,background-color,border-color] duration-fast active:scale-[0.98]
                          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                active ? "bg-primary border-primary text-on-primary" : "bg-surface-2 border-line text-ink"
              }`}
            >
              <span className={active ? "" : "text-ink-3"}>{opt.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-headline">{opt.label}</p>
                {opt.sub && (
                  <p className={`text-label font-medium mt-0.5 ${active ? "opacity-90" : "text-ink-3"}`}>
                    {opt.sub}
                  </p>
                )}
              </div>
              {active && (
                <span className="relative w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" aria-hidden>
                  <span className="absolute inset-0 rounded-full bg-on-primary opacity-[0.3]" />
                  {multi
                    ? <Check size={14} strokeWidth={3} className="relative" />
                    : <span className="relative w-2.5 h-2.5 rounded-full bg-on-primary" />}
                </span>
              )}
            </button>
          );
        })}
        {footer}
      </div>

      {/* Navigatie */}
      <div className="flex gap-3 pt-4">
        {onBack && (
          <Button variant="secondary" size="lg" className="flex-1" onClick={onBack}>
            {t("common.back")}
          </Button>
        )}
        <Button size="lg" className="flex-[2]" onClick={onNext} disabled={nextDisabled}>
          {displayNextLabel}
          <ChevronRight size={16} aria-hidden />
        </Button>
      </div>
    </div>
  );
}

// ── Hoofd-component ───────────────────────────────────────────────────────────

interface PlannerFlowProps {
  /** Optionele callback — als opgegeven, wordt dit aangeroepen i.p.v. redirect naar /plan/results */
  onComplete?: (profile: PlannerProfile) => void;
}

export default function PlannerFlow({ onComplete }: PlannerFlowProps = {}) {
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const { t } = useT();

  const GROUP_OPTIONS     = defsToOptions(GROUP_DEFS, t);
  const TIME_OPTIONS      = defsToOptions(TIME_DEFS, t);
  const TRANSPORT_OPTIONS = defsToOptions(TRANSPORT_DEFS, t);
  const VIBE_OPTIONS      = defsToOptions(VIBE_DEFS, t);
  const PACE_OPTIONS      = defsToOptions(PACE_DEFS, t);

  const [step,      setStep]      = useState(0);
  const [direction, setDirection] = useState(1);

  // Antwoorden
  const [group,     setGroup]     = useState<GroupType | null>(null);
  const [time,      setTime]      = useState<TimeBudget | null>(null);
  const [transport, setTransport] = useState<Transport | null>(null);
  const [vibes,     setVibes]     = useState<Vibe[]>([]);
  const [pace,      setPace]      = useState<Pace | null>(null);
  const [needs,     setNeeds]     = useState<Need[]>([]);
  // Zolang de gebruiker de wensen niet zelf aanraakt, volgt "Kinderen" de groep Familie
  const [needsTouched, setNeedsTouched] = useState(false);

  const TOTAL = 5;

  // Vorige keuzes vooraf invullen (bijv. na "Aanpassen" op de resultaten)
  const [hasSaved, setHasSaved] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PLANNER_PROFILE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<PlannerProfile>;
        const ok = <T,>(defs: OptionDef<T>[], v: unknown): v is T => defs.some((d) => d.value === v);
        if (ok(GROUP_DEFS, p.group))         setGroup(p.group);
        if (ok(TIME_DEFS, p.time))           setTime(p.time);
        if (ok(TRANSPORT_DEFS, p.transport)) setTransport(p.transport);
        if (Array.isArray(p.vibes))          setVibes(p.vibes.filter((v): v is Vibe => ok(VIBE_DEFS, v)));
        if (ok(PACE_DEFS, p.pace))           setPace(p.pace);
        if (Array.isArray(p.needs)) {
          setNeeds(p.needs.filter((n): n is Need => NEED_DEFS.some((d) => d.value === n)));
          setNeedsTouched(true);
        }
      }
      setHasSaved(!onComplete && !!localStorage.getItem(PLANNER_RESULT_KEY));
    } catch { /* ongeldige opslag: gewoon leeg beginnen */ }
  }, [onComplete]);

  function goNext() {
    setDirection(1);
    setStep((s) => s + 1);
  }
  function goBack() {
    setDirection(-1);
    setStep((s) => s - 1);
  }

  function toggleVibe(v: Vibe) {
    setVibes((prev) =>
      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
    );
  }

  function chooseGroup(g: GroupType) {
    setGroup(g);
    if (!needsTouched) setNeeds(g === "family" ? ["kids"] : []);
  }

  function toggleNeed(n: Need) {
    setNeedsTouched(true);
    setNeeds((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));
  }

  function finish(chosenPace: Pace | null = pace) {
    if (!group || !time || !transport || !chosenPace) return;
    const profile: PlannerProfile = { group, time, transport, vibes, pace: chosenPace, needs };
    localStorage.setItem(PLANNER_PROFILE_KEY, JSON.stringify(profile));
    if (onComplete) {
      onComplete(profile);
    } else {
      router.push(`/${locale}/plan/results`);
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      {/* Header */}
      <div className="flex-shrink-0 px-5 pt-safe pb-4 bg-surface-2 border-b border-line">
        <p className="pt-6 text-caption font-bold uppercase tracking-widest mb-0.5 text-primary">
          {t("planner.header_eyebrow")}
        </p>
        <h1 className="text-title text-ink">
          {t("planner.header_title")}
        </h1>
        {hasSaved && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            icon={<Bookmark size={16} aria-hidden />}
            onClick={() => router.push(`/${locale}/plan/results?saved=1`)}
          >
            {t("planner.open_saved")}
          </Button>
        )}
      </div>

      {/* Stappen */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="absolute inset-0 px-5 pt-6 pb-20 flex flex-col"
          >
            {step === 0 && (
              <StepCard
                title={t("planner.step_group")}
                options={GROUP_OPTIONS}
                selected={group ?? ("" as GroupType)}
                onSelect={chooseGroup}
                onNext={goNext}
                step={step}
                total={TOTAL}
                nextDisabled={!group}
                footer={
                  <div className="pt-3">
                    <p className="text-label font-medium text-ink-2 mb-2">{t("planner.needs_title")}</p>
                    <div className="flex flex-wrap gap-2">
                      {NEED_DEFS.map((d) => (
                        <Chip key={d.value} icon={d.icon} selected={needs.includes(d.value)} onClick={() => toggleNeed(d.value)}>
                          {t(d.labelKey)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                }
              />
            )}
            {step === 1 && (
              <StepCard
                title={t("planner.step_time")}
                options={TIME_OPTIONS}
                selected={time ?? ("" as TimeBudget)}
                onSelect={(v) => { setTime(v); goNext(); }}
                onNext={goNext}
                onBack={goBack}
                step={step}
                total={TOTAL}
                nextDisabled={!time}
              />
            )}
            {step === 2 && (
              <StepCard
                title={t("planner.step_transport")}
                options={TRANSPORT_OPTIONS}
                selected={transport ?? ("" as Transport)}
                onSelect={(v) => { setTransport(v); goNext(); }}
                onNext={goNext}
                onBack={goBack}
                step={step}
                total={TOTAL}
                nextDisabled={!transport}
              />
            )}
            {step === 3 && (
              <StepCard
                title={t("planner.step_vibe")}
                sub={t("planner.step_vibe_sub")}
                options={VIBE_OPTIONS}
                selected={vibes}
                multi
                onSelect={toggleVibe}
                onNext={goNext}
                onBack={goBack}
                step={step}
                total={TOTAL}
              />
            )}
            {step === 4 && (
              <StepCard
                title={t("planner.step_pace")}
                options={PACE_OPTIONS}
                selected={pace ?? ("" as Pace)}
                onSelect={(v) => { setPace(v); finish(v); }}
                onNext={() => finish()}
                onBack={goBack}
                step={step}
                total={TOTAL}
                nextLabel={t("planner.cta")}
                nextDisabled={!pace}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
