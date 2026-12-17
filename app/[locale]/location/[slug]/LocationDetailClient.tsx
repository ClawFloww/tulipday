"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  ArrowLeft, MapPin, Star, Heart, Navigation,
  ChevronRight, Camera, Clock, Footprints, ParkingCircle,
  ShieldCheck, Flower2, Users, Plus, Share2, Check, ExternalLink, SearchX,
  Ban, Car, VolumeX, Ticket, Trash2, type LucideIcon,
} from "lucide-react";
import { useTranslated } from "@/hooks/useTranslated";
import { fetchBloomForecasts, type BloomForecast } from "@/lib/bloomForecast";
import { isBloomSeason } from "@/lib/bloomStatus";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n-context";
import { flowerLabels } from "@/lib/routeLabels";
import { publicUrl, resolveParam } from "@/lib/links";
import { CATEGORY_ICON } from "@/lib/mapIcons";
import { isCurrentlyOpen, getWeekSchedule } from "@/lib/openingHours";
import { currentUserId, ensureUser } from "@/lib/auth";
import { track } from "@/lib/analytics";
import { trackPartnerEvent } from "@/lib/tracking/partnerEvents";
import { isHighlighted, usePartnerListings } from "@/lib/partnerListings";
import { Badge } from "@/components/ui/Badge";
import { BloomBadge } from "@/components/ui/BloomBadge";
import { PartnerBadge } from "@/components/ui/PartnerBadge";
import { PartnerOffer } from "@/components/ui/PartnerOffer";
import { PhotoCredit } from "@/components/ui/PhotoCredit";
import { BloomForecastLine } from "@/components/ui/BloomForecastLine";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { GoogleReviews } from "@/components/ui/GoogleReviews";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";
import PhotoUploadSheet from "@/components/ui/PhotoUploadSheet";
import LocationPhotoGallery, { PendingPhoto } from "@/components/ui/LocationPhotoGallery";
import UnsplashPhotoFeed from "@/components/UnsplashPhotoFeed";
import type { Location, AccessType, Category } from "@/lib/types";
import type { DayKey } from "@/lib/openingHours";
import { unsplashLoader } from "@/lib/unsplash";

const CATEGORY_TONE: Record<Category, "primary" | "info" | "warning" | "neutral" | "success"> = {
  flower_field: "primary",
  photo_spot:   "info",
  attraction:   "warning",
  food:         "warning",
  parking:      "neutral",
  bike_rental:  "success",
  heritage:     "warning",
};

const CROWD_KEYS = ["crowd_very_quiet", "crowd_quiet", "crowd_moderate", "crowd_busy", "crowd_very_busy"];
const CROWD_COLORS = ["bg-success", "bg-success", "bg-warning", "bg-warning", "bg-danger"];

// Hoogte van de actiebalk boven de navigatiebalk (+ marge), voor de paginapadding
const ACTION_BAR_HEIGHT        = 88;
const ACTION_BAR_HEIGHT_SITE   = 144;

function InfoCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="bg-surface-2 rounded-2xl border border-line p-4 flex flex-col gap-1.5">
      <div className="flex items-center gap-2 text-ink-3">
        {icon}
        <span className="text-caption font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-body font-bold leading-snug text-ink">{value}</p>
      {sub && <p className="text-label font-normal leading-snug text-ink-2">{sub}</p>}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="min-h-screen bg-surface" aria-busy="true">
      <Skeleton className="h-72 w-full !rounded-none" />
      <div className="px-5 py-5 space-y-4">
        <Skeleton className="h-6 w-24 !rounded-full" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton variant="text" lines={3} />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    </div>
  );
}

export default function LocationDetailPage() {
  const params       = useParams<{ slug: string; locale: string }>();
  const searchParams = useSearchParams();
  const slug         = resolveParam(params.slug, searchParams, "slug");
  const router       = useRouter();
  const { t }        = useT();

  const [row, setRow] = useState<Location | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [imgError, setImgError] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadKey, setUploadKey]   = useState(0);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const partnerListings = usePartnerListings();
  const [copied, setCopied] = useState(false);
  const [showStreetView, setShowStreetView] = useState(false);
  const [forecast, setForecast] = useState<BloomForecast | null>(null);

  useEffect(() => {
    if (!slug) return;
    supabase.from("locations").select("*").eq("slug", slug).eq("is_active", true).single()
      .then(({ data, error }) => {
        if (error || !data) setNotFound(true);
        else {
          setRow(data);
          track("location_detail", { location_id: data.id, slug, bloom_status: data.bloom_status ?? null, category: data.category });
        }
        setLoading(false);
      });
  }, [slug]);

  const translate = useTranslated("location", row ? [row.id] : []);
  const location  = useMemo(() => (row ? translate(row) : null), [row, translate]);

  const forecastFor = location?.category === "flower_field" ? location.id : null;
  useEffect(() => {
    if (!forecastFor || !isBloomSeason()) return;
    fetchBloomForecasts([forecastFor]).then((m) => setForecast(m.get(forecastFor) ?? null));
  }, [forecastFor]);

  useEffect(() => {
    if (!location) return;
    currentUserId().then(async (userId) => {
      if (!userId) return;
      const { data } = await supabase.from("saved_items").select("id")
        .eq("user_id", userId).eq("item_type", "location").eq("item_id", location.id)
        .maybeSingle();
      setSaved(!!data);
    });
  }, [location]);

  async function handleSave() {
    if (!location || saving) return;
    setSaving(true);
    const userId = await ensureUser();
    if (!userId) { setSaving(false); toast.error(t("location.save_failed")); return; }
    if (saved) {
      const { error } = await supabase.from("saved_items").delete()
        .eq("user_id", userId).eq("item_type", "location").eq("item_id", location.id);
      if (error) toast.error(t("location.save_failed"));
      else {
        setSaved(false);
        toast.info(t("saved_page.removed"));
        track("save", { location_id: location.id, action: "unsave" });
      }
    } else {
      const { error } = await supabase.from("saved_items").insert({ item_type: "location", item_id: location.id });
      if (error) toast.error(t("location.save_failed"));
      else {
        setSaved(true);
        toast.success(t("common.saved"));
        track("save", { location_id: location.id, action: "save" });
      }
    }
    setSaving(false);
  }

  function handleNavigate() {
    if (!location?.latitude || !location?.longitude) return;
    track("navigate", { location_id: location.id });
    trackPartnerEvent(location.id, "cta_clicked", { cta: "directions", source: "detail" });
    // In-app navigatie (fase 3); Google/Apple Maps blijft daar als terugvaloptie
    const query = new URLSearchParams({
      dest: `${location.latitude},${location.longitude}`,
      name: location.title,
      mode: "bike",
      loc:  location.id,
    });
    router.push(`/${params.locale}/navigate?${query.toString()}`);
  }

  async function handleShare() {
    if (!location) return;
    const url = publicUrl(`/${params.locale}/location/${location.slug}`);
    const shareData = {
      title: location.title,
      text: location.short_description ?? t("location.share_text", { title: location.title }),
      url,
    };
    track("share", { location_id: location.id });
    if (typeof navigator.share === "function") {
      try { await navigator.share(shareData); return; } catch { /* cancelled */ }
    }
    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t("common.copied"));
      setTimeout(() => setCopied(false), 2000);
    } catch { /* no clipboard access */ }
  }

  if (loading) return <DetailSkeleton />;

  if (notFound || !location) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center pb-safe-nav">
        <EmptyState icon={<SearchX size={28} />} title={t("location.not_found_title")}
                    description={t("location.not_found_desc")}
                    actionLabel={t("common.go_back")} onAction={() => router.back()} />
      </div>
    );
  }

  const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  // Embed API (gratis, interactief) ipv Static API (betaald)
  const streetViewEmbedUrl = location.latitude && location.longitude && mapsKey
    ? `https://www.google.com/maps/embed/v1/streetview?key=${mapsKey}&location=${location.latitude},${location.longitude}&fov=90&pitch=10`
    : null;

  const fallback = "/images/route-fallback.jpg";
  const mainPhoto = location.image_url ?? fallback;
  const displayImage = imgError ? fallback : mainPhoto;

  const catTone = CATEGORY_TONE[location.category] ?? "neutral";
  const CategoryIcon = CATEGORY_ICON[location.category] ?? MapPin;
  const crowdIdx = Math.min((location.crowd_score ?? 1) - 1, 4);

  const accessMap: Record<AccessType, { label: string; desc: string }> = {
    roadside_only:     { label: t("access.roadside"), desc: t("access.roadside_desc") },
    public_access:     { label: t("access.public"),   desc: t("access.public_desc")   },
    private_view_only: { label: t("access.private"),  desc: t("access.private_desc")  },
  };
  // Vrij te betreden, maar met online kaartverkoop en zonder label "gratis": kaartje nodig
  const needsTicket = location.access_type === "public_access" && !!location.ticket_url && !location.tags?.includes("free");
  // "Vrij te betreden" zegt niets bij een winkel, eetgelegenheid of parkeerplaats
  const hideAccess = location.category === "bike_rental" || location.category === "food" || location.category === "parking";
  const access = hideAccess
    ? null
    : needsTicket
    ? { label: t("access.ticket"), desc: t("access.ticket_desc") }
    : location.access_type ? accessMap[location.access_type] : null;

  // In een pluktuin mag je juist plukken: dan geen regel "Pluk nooit bloemen"
  const canPick = location.tags?.includes("pick_garden") ?? false;
  const etiquetteRules = [
    ...(canPick ? [] : [{ Icon: Flower2, rule: t("location.etiquette_rule1") }]),
    { Icon: Ban,     rule: t("location.etiquette_rule2") },
    { Icon: Car,     rule: t("location.etiquette_rule3") },
    { Icon: Camera,  rule: t("location.etiquette_rule4") },
    { Icon: VolumeX, rule: t("location.etiquette_rule5") },
    { Icon: Trash2,  rule: t("location.etiquette_rule6") },
  ] satisfies { Icon: LucideIcon; rule: string }[];

  return (
    <div className="min-h-screen bg-surface"
         style={{ paddingBottom: `calc(var(--nav-height) + env(safe-area-inset-bottom) + ${location.website_url || location.ticket_url ? ACTION_BAR_HEIGHT_SITE : ACTION_BAR_HEIGHT}px)` }}>

      {/* Street View begint onder de bovenbalk, zodat onze knoppen niet over die van Google vallen */}
      <div className={`relative overflow-hidden bg-surface-3 ${
        showStreetView && streetViewEmbedUrl
          ? "h-[calc(18rem+env(safe-area-inset-top)+64px)] sm:h-[calc(24rem+env(safe-area-inset-top)+64px)]"
          : "h-72 sm:h-96"
      }`}>
        {showStreetView && streetViewEmbedUrl ? (
          <div className="absolute inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top)+64px)]">
            <iframe
              src={streetViewEmbedUrl}
              title="Street View"
              className="w-full h-full border-0"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        ) : (
          <>
            <Image
              src={displayImage}
              loader={unsplashLoader(displayImage)}
              alt={location.title}
              fill
              className="object-cover transition-opacity duration-300"
              onError={() => setImgError(true)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/20" />
          </>
        )}

        {/* Bovenbalk: terug + Street View, onder de notch */}
        <div className="absolute inset-x-4 z-10 flex items-center justify-between top-[calc(env(safe-area-inset-top)+12px)]">
          <IconButton variant="overlay" aria-label={t("location.back")} onClick={() => router.back()}>
            <ArrowLeft size={20} />
          </IconButton>
          {streetViewEmbedUrl && (
            <button
              onClick={() => setShowStreetView((v) => !v)}
              aria-pressed={showStreetView}
              className={`flex items-center gap-1.5 min-h-touch px-4 rounded-full backdrop-blur-md text-label transition-colors duration-fast active:scale-95
                          ${showStreetView ? "bg-surface-2 text-ink shadow-md" : "bg-black/40 text-white"}`}
            >
              <MapPin size={14} aria-hidden />
              {showStreetView ? t("location.photo_view") : "Street View"}
            </button>
          )}
        </div>

        {location.bloom_status && (
          // Vaste achtergrond zodat de badge leesbaar blijft op elke foto.
          // In Street View bovenin tussen de knoppen, niet over de bediening van Google.
          <div className={`absolute rounded-full bg-surface-2 shadow-md ${
            showStreetView && streetViewEmbedUrl
              ? "left-1/2 -translate-x-1/2 top-[calc(env(safe-area-inset-top)+20px)]"
              : "bottom-4 left-4"
          }`}>
            <BloomBadge status={location.bloom_status} />
          </div>
        )}
        {location.photo_score != null && !(showStreetView && streetViewEmbedUrl) && (
          <div className="absolute bottom-4 right-4 flex items-center gap-0.5 bg-black/40 backdrop-blur-md px-2.5 py-1.5 rounded-full"
               aria-label={`${t("location.photo_score")}: ${location.photo_score}/5`}>
            {Array.from({ length: location.photo_score }).map((_, i) => (
              <Star key={i} size={12} className="text-warning fill-current" aria-hidden />
            ))}
          </div>
        )}
      </div>

      {location.image_credit_name && location.image_credit_url && !imgError && !showStreetView && (
        <PhotoCredit name={location.image_credit_name} url={location.image_credit_url} className="px-5 pt-2" />
      )}

      <div className="px-5 py-5 space-y-6">

        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge tone={catTone} icon={<CategoryIcon size={11} />}>{t(`category.${location.category}`)}</Badge>
            {isHighlighted(partnerListings.get(location.id)) && <PartnerBadge />}
          </div>
          <h1 className="text-display text-ink mb-1">{location.title}</h1>
          <BloomForecastLine forecast={forecast} bloomStatus={location.bloom_status} className="mb-1" />
          {location.address && (
            <p className="flex items-center gap-1.5 text-body text-ink-2">
              <MapPin size={14} className="text-primary flex-shrink-0" aria-hidden /> {location.address}
            </p>
          )}
          {location.photo_score != null && (
            <div className="flex items-center gap-1 mt-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={16} aria-hidden
                      className={i < location.photo_score! ? "text-warning fill-current" : "text-line-strong fill-current"} />
              ))}
              <span className="text-caption ml-1 text-ink-3">{t("location.photo_score")}</span>
            </div>
          )}
        </div>

        {location.short_description && (
          <p className="text-body leading-relaxed text-ink-2">{location.short_description}</p>
        )}

        <PartnerOffer listing={partnerListings.get(location.id)} />

        <div className="grid grid-cols-2 gap-3 empty:hidden">
          {location.best_visit_time && (
            <InfoCard icon={<Clock size={15} />} label={t("location.best_time")} value={location.best_visit_time} />
          )}
          {location.parking_info && (
            <InfoCard
              icon={<ParkingCircle size={15} />}
              label={t("location.parking")}
              value={location.parking_info.split(".")[0]}
              sub={location.parking_info.includes(".") ? location.parking_info.slice(location.parking_info.indexOf(".") + 1).trim() : undefined}
            />
          )}
          {access && (
            <InfoCard icon={<Footprints size={15} />} label={t("location.access")} value={access.label} sub={access.desc} />
          )}
          {location.flower_type && (
            <InfoCard
              icon={<Flower2 size={15} />}
              label={t("location.flower_type")}
              value={flowerLabels(location.flower_type, t).join(", ")}
            />
          )}
        </div>

        {location.category === "food" && (
          <OpeningHoursCard hours={location.opening_hours} t={t} />
        )}

        <GoogleReviews locationId={location.id} category={location.category} />

        {location.crowd_score != null && (
          <div className="bg-surface-2 rounded-2xl border border-line p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-ink-3">
              <Users size={15} />
              <span className="text-caption font-semibold uppercase tracking-wide">{t("location.crowd_level")}</span>
            </div>
            <div className="flex gap-1.5" aria-hidden>
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className={`flex-1 h-2 rounded-full ${i < location.crowd_score! ? CROWD_COLORS[crowdIdx] : "bg-surface-3"}`} />
              ))}
            </div>
            <p className="text-body font-bold text-ink">{t(`location.${CROWD_KEYS[crowdIdx]}`)}</p>
          </div>
        )}

        {(location.category === "photo_spot" || (location.photo_score ?? 0) >= 4) && (
          <div className="bg-surface-2 rounded-2xl border border-line p-4">
            <div className="flex items-center gap-2 mb-3">
              <Camera size={16} className="text-info" />
              <h3 className="text-headline text-ink">{t("location.photography_tips")}</h3>
            </div>
            <ul className="space-y-2">
              {(["tip_golden_hour", "tip_wide_angle", "tip_overcast", "tip_low_angle"] as const).map((key) => (
                <li key={key} className="flex items-start gap-2 text-label font-normal text-ink-2">
                  <ChevronRight size={14} className="mt-0.5 flex-shrink-0 text-info" aria-hidden /> {t(`location.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <UnsplashPhotoFeed locationId={location.id} locationName={location.title} />

        {location.full_description && (
          <div>
            <h2 className="text-headline text-ink mb-2">{t("location.about")}</h2>
            <p className="text-body leading-relaxed whitespace-pre-line text-ink-2">{location.full_description}</p>
          </div>
        )}

        {/* ── Foto galerij ── */}
        <div>
          <LocationPhotoGallery locationId={location.id} pendingPhotos={pendingPhotos} />
          <button
            onClick={() => { setUploadKey((k) => k + 1); setShowUpload(true); }}
            className="mt-3 w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl
                       border-2 border-dashed border-line-strong text-primary font-bold text-body
                       hover:border-primary hover:bg-primary-subtle transition-colors duration-fast
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Plus size={16} /> {t("photos.upload_button")}
          </button>
        </div>

        {(location.category === "flower_field" || location.category === "attraction" || location.category === "photo_spot" || location.category === "heritage") && (
          <div className="rounded-2xl p-4 bg-primary-subtle">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck size={16} className="text-primary" />
              <h3 className="text-headline text-primary">{t("location.etiquette_title")}</h3>
            </div>
            <ul className="space-y-3">
              {etiquetteRules.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <item.Icon size={16} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden />
                  <p className="text-label font-normal leading-snug text-ink-2">{item.rule}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Blijft gemount voor de sluitanimatie; nieuwe key per opening = lege stappen */}
      <PhotoUploadSheet
        key={uploadKey}
        open={showUpload}
        locationId={location.id}
        onClose={() => setShowUpload(false)}
        onUploaded={(id, url) => {
          setPendingPhotos((prev) => [{ id, previewUrl: url }, ...prev]);
        }}
      />

      {/* Actiebalk — boven de navigatiebalk, niet erachter */}
      <div className="fixed left-0 right-0 bottom-nav z-40 px-4 pt-3 pb-3 nav-glass border-t border-line">
        {(location.website_url || location.ticket_url) && (
          <div className="max-w-lg mx-auto mb-2 flex gap-2">
            {location.website_url && (
              <a
                href={location.website_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track("website_click", { location_id: location.id, category: location.category, source: "detail" });
                  trackPartnerEvent(location.id, "cta_clicked", { cta: "website", source: "detail" });
                }}
                className="flex-1 flex items-center justify-center gap-2 min-h-touch rounded-xl text-label
                           bg-surface-3 text-ink-2 active:scale-[0.98] transition-transform duration-fast
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ExternalLink size={15} aria-hidden />
                {t("location.visit_website")}
              </a>
            )}
            {location.ticket_url && (
              <a
                href={location.ticket_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track("ticket_click", { location_id: location.id, category: location.category, source: "detail" });
                  trackPartnerEvent(location.id, "cta_clicked", { cta: "reserve", source: "detail" });
                }}
                className="flex-1 flex items-center justify-center gap-2 min-h-touch rounded-xl text-label font-bold
                           bg-primary-subtle text-primary active:scale-[0.98] transition-transform duration-fast
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Ticket size={15} aria-hidden />
                {t("location.buy_tickets")}
              </a>
            )}
          </div>
        )}
        <div className="flex gap-2 max-w-lg mx-auto">
          <Button size="lg" className="flex-1" icon={<Navigation size={18} />}
                  onClick={handleNavigate} disabled={!location.latitude}>
            {t("common.navigate")}
          </Button>
          <Button size="lg" variant={saved ? "primary" : "secondary"} loading={saving} onClick={handleSave}
                  aria-label={saved ? t("common.saved") : t("common.save")} aria-pressed={saved} className="!px-4">
            {!saving && <Heart size={18} className={saved ? "fill-current" : "text-primary"} />}
          </Button>
          <Button size="lg" variant="secondary" onClick={handleShare} aria-label={t("common.share")} className="!px-4">
            {copied ? <Check size={18} className="text-success" /> : <Share2 size={18} />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function OpeningHoursCard({
  hours,
  t,
}: {
  hours: import("@/lib/openingHours").OpeningHours | null;
  t: (k: string) => string;
}) {
  const isOpen = isCurrentlyOpen(hours);
  const today  = (["sun","mon","tue","wed","thu","fri","sat"] as DayKey[])[new Date().getDay()];

  return (
    <div className="bg-surface-2 rounded-2xl border border-line p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-ink-3">
          <Clock size={15} />
          <span className="text-caption font-semibold uppercase tracking-wide">{t("location.opening_hours")}</span>
        </div>
        {isOpen === true && (
          <Badge tone="success" icon={<span className="block w-1.5 h-1.5 rounded-full bg-success animate-pulse" />}>
            {t("location.open_now")}
          </Badge>
        )}
        {isOpen === false && (
          <Badge tone="danger" icon={<span className="block w-1.5 h-1.5 rounded-full bg-danger" />}>
            {t("location.closed_now")}
          </Badge>
        )}
      </div>

      {/* Schedule */}
      {hours ? (
        <div className="grid grid-cols-7 gap-1 text-center">
          {getWeekSchedule(hours).map(({ key, schedule }) => {
            const isToday = key === today;
            return (
              <div key={key} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 px-0.5
                ${isToday ? "bg-primary-subtle" : ""}`}>
                <span className={`text-caption font-bold uppercase ${isToday ? "text-primary" : "text-ink-3"}`}>
                  {t(`location.day_${key}`)}
                </span>
                {schedule ? (
                  <>
                    <span className="text-caption font-bold leading-tight text-ink">
                      {schedule[0]}
                    </span>
                    <span className="text-caption leading-tight text-ink-3">
                      {schedule[1]}
                    </span>
                  </>
                ) : (
                  <span className="text-caption font-medium text-ink-3">—</span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-body text-ink-3">{t("location.hours_unknown")}</p>
      )}
    </div>
  );
}
