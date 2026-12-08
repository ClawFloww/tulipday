"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Bell, Bike, Check, CheckCircle2, CloudOff, Eye, Flower2, Loader2, MapPin, Route as RouteIcon,
  type LucideIcon,
} from "lucide-react";
import { ensureUser } from "@/lib/auth";
import { tap } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import { apiUrl } from "@/lib/links";
import { supabase } from "@/lib/supabase";
import {
  isPremium,
  refreshPremium,
  CURRENT_SEASON_YEAR,
  DAY_PASS_PRICE,
  SEASON_PASS_PRICE,
  formatPriceEur,
  type PassType,
} from "@/lib/premium";
import { fetchActiveSeason, isWithinSeason, type Season } from "@/lib/season";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";

const FEATURE_DEFS = [
  { labelKey: "premium.feature_10_locations",     free: true,  season: true },
  { labelKey: "premium.feature_all_locations",    free: false, season: true },
  { labelKey: "premium.feature_2_routes",         free: true,  season: true },
  { labelKey: "premium.feature_all_routes",       free: false, season: true },
  { labelKey: "premium.feature_basic_map",        free: true,  season: true },
  { labelKey: "premium.feature_bloom_alerts",     free: false, season: true },
  { labelKey: "premium.feature_street_view",      free: false, season: true },
  { labelKey: "premium.feature_exclusive_routes", free: false, season: true },
];

const CARD_FEATURE_DEFS: { Icon: LucideIcon; labelKey: string }[] = [
  { Icon: MapPin,    labelKey: "premium.feature_all_locations" },
  { Icon: RouteIcon, labelKey: "premium.feature_all_routes"    },
  { Icon: Bell,      labelKey: "premium.feature_bloom_alerts"  },
  { Icon: Bike,      labelKey: "premium.card_label_exclusive"  },
  { Icon: CloudOff,  labelKey: "premium.card_label_offline"    },
  { Icon: Eye,       labelKey: "premium.feature_street_view"   },
];

export default function PremiumPage() {
  const router = useRouter();
  const { t, locale } = useT();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [premium, setPremium] = useState(false);
  // Afstand van het herroepingsrecht (art. 6:230p BW); de server controleert het ook
  const [waiver, setWaiver] = useState(false);
  const [pass, setPass] = useState<PassType>("season");
  const [season, setSeason] = useState<Season | null>(null);

  useEffect(() => {
    setPremium(isPremium());
    refreshPremium().then(setPremium);
    fetchActiveSeason(supabase).then((s) => {
      setSeason(s);
      // Vanaf de dagpas-knop op home (?pass=day): dagpas voorselecteren als die te koop is
      if (s && isWithinSeason(s) && new URLSearchParams(window.location.search).get("pass") === "day") setPass("day");
    });
  }, []);

  const year = season?.year ?? CURRENT_SEASON_YEAR;
  // Een dagpas is alleen te koop in het seizoen (de server controleert het ook)
  const dayPassAvailable = !!season && isWithinSeason(season);
  const PASS_OPTIONS: { id: PassType; label: string; disabled: boolean }[] = [
    { id: "season", label: t("premium.season_pass_label", { year }), disabled: false },
    { id: "day",    label: t("premium.day_pass_label"),              disabled: !dayPassAvailable },
  ];

  async function handleCheckout() {
    tap();
    setBusy(true);
    setFailed(false);
    try {
      // De aankoop wordt aan het account gekoppeld; de server leest de gebruiker uit het token
      await ensureUser();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("no session");

      const res = await fetch(apiUrl("/api/premium/checkout"), {
        method:  "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body:    JSON.stringify({ locale, waiver, pass }),
      });
      const { url } = await res.json();
      if (!res.ok || !url) throw new Error("checkout failed");
      window.location.href = url;
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface pb-safe-nav">

      <header className="px-5 pt-safe bg-surface-2 border-b border-line">
        <div className="flex items-center gap-3 pt-6 pb-4">
          <IconButton variant="ghost" aria-label={t("common.back")} onClick={() => router.back()} className="-ml-2.5">
            <ArrowLeft size={20} />
          </IconButton>
          <div>
            <h1 className="text-headline text-ink">{t("premium.title")}</h1>
            <p className="text-caption mt-0.5 text-ink-3">{t("premium.subtitle")}</p>
          </div>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-3">

        {/* Vergelijkingstabel gratis vs. seizoenspas */}
        <div className="rounded-2xl overflow-hidden bg-surface-2 border border-line shadow-card">
          <div className="grid grid-cols-[1fr_72px_72px] px-4 py-2.5 bg-surface-3 border-b border-line">
            <span className="text-caption font-bold uppercase tracking-widest text-ink-3">{t("premium.col_feature")}</span>
            <span className="text-caption font-bold uppercase tracking-widest text-center text-ink-3">{t("premium.col_free")}</span>
            <span className="text-caption font-bold uppercase tracking-widest text-center text-primary">{t("premium.col_season")}</span>
          </div>
          {FEATURE_DEFS.map((f, i) => (
            <div key={f.labelKey}
                 className={`grid grid-cols-[1fr_72px_72px] items-center px-4 py-3 ${i > 0 ? "border-t border-line" : ""}`}>
              <span className="text-body text-ink-2">{t(f.labelKey)}</span>
              <span className="flex justify-center">
                {f.free
                  ? <Check size={16} className="text-success" strokeWidth={3} aria-label="✓" />
                  : <span className="text-body font-bold text-ink-3 opacity-40" aria-hidden>—</span>}
              </span>
              <span className="flex justify-center">
                <Check size={16} className="text-primary" strokeWidth={3} aria-label="✓" />
              </span>
            </div>
          ))}
        </div>

        {/* Seizoenspas-kaart */}
        <div className="rounded-3xl p-5 relative overflow-hidden bg-primary text-on-primary shadow-lg">
          <Flower2 aria-hidden size={140} strokeWidth={1.2}
                   className="absolute -right-6 -top-6 opacity-[0.12] rotate-12 pointer-events-none" />

          {!premium && (
            <div role="radiogroup" aria-label={t("premium.choose_pass")}
                 className="relative grid grid-cols-2 gap-1 p-1 mb-4 rounded-2xl bg-black/20 border border-white/20">
              {PASS_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  role="radio"
                  aria-checked={pass === o.id}
                  disabled={o.disabled}
                  onClick={() => { tap(); setPass(o.id); }}
                  className={`min-h-touch rounded-xl px-2 text-label transition-colors duration-fast disabled:opacity-50
                              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white
                              ${pass === o.id ? "bg-on-primary text-tulip-500 font-semibold" : "text-white/90"}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {!premium && !dayPassAvailable && (
            <p className="relative -mt-2 mb-4 text-caption text-white/70">{t("premium.day_pass_off_season")}</p>
          )}

          <div className="relative flex items-start justify-between mb-4 gap-3">
            <div>
              <p className="text-caption font-bold uppercase tracking-widest text-white/70 mb-1">
                {pass === "day" ? t("premium.day_pass_label") : t("premium.season_pass_label", { year })}
              </p>
              <span className="block text-[42px] font-extrabold leading-none tracking-tight font-mono">
                {formatPriceEur(pass === "day" ? DAY_PASS_PRICE : SEASON_PASS_PRICE)}
              </span>
              <p className="text-caption text-white/70 mt-1">
                {pass === "day" ? t("premium.day_pass_valid") : t("premium.valid_until")}
              </p>
            </div>
          </div>

          <ul className="relative grid grid-cols-2 gap-x-2 gap-y-2.5 mb-5">
            {CARD_FEATURE_DEFS.map(({ Icon, labelKey }) => (
              <li key={labelKey} className="flex items-center gap-2 text-label text-white/90">
                <Icon size={15} className="flex-shrink-0" aria-hidden />
                {t(labelKey)}
              </li>
            ))}
          </ul>

          {premium ? (
            <p className="relative flex items-center justify-center gap-2 min-h-[54px] rounded-2xl bg-white/15 text-headline">
              <CheckCircle2 size={18} aria-hidden /> {t("premium.already_active")}
            </p>
          ) : (
            <>
              <label className="relative flex items-start gap-3 mb-4 min-h-touch cursor-pointer text-label font-normal leading-relaxed text-white/90">
                <input
                  type="checkbox"
                  checked={waiver}
                  onChange={(e) => setWaiver(e.target.checked)}
                  className="mt-0.5 w-5 h-5 flex-shrink-0 accent-white cursor-pointer"
                />
                <span>
                  {t("premium.waiver_label")}{" "}
                  <a href="/terms" target="_blank" rel="noopener" className="underline font-semibold text-white">
                    {t("premium.terms_link")}
                  </a>
                </span>
              </label>

              {/* Witte knop op rood vlak: omgekeerde primaire knop */}
              <button
                onClick={handleCheckout}
                disabled={busy || !waiver}
                className="relative w-full min-h-[54px] rounded-2xl bg-on-primary text-tulip-500 text-headline
                           flex items-center justify-center gap-2 shadow-md
                           active:scale-[0.97] transition-transform duration-fast disabled:opacity-60
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
              >
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
                {pass === "day" ? t("premium.activate_day_cta") : t("premium.activate_cta")}
              </button>
              {failed && (
                <p role="alert" className="relative mt-2 text-center text-label text-white">
                  {t("premium.checkout_error")}
                </p>
              )}
            </>
          )}
        </div>

        {!premium && (
          <Button variant="ghost" fullWidth onClick={() => router.back()}>
            {t("premium.continue_free")}
          </Button>
        )}

        <p className="text-center text-caption pb-2 text-ink-3">
          {t("premium.payment_footer")}
        </p>

      </div>
    </div>
  );
}
