"use client";

// Twee rijen icoontegels, horizontaal scrollbaar. Bovenste rij filtert de
// feed (actieve tegel met rode rand en rood label); onderste rij zijn snelkoppelingen.

import {
  Bike, Camera, CloudSun, FerrisWheel, Flower2, GalleryHorizontalEnd, Heart, Route, Sparkles, Star,
  TicketPercent, UtensilsCrossed, type LucideIcon,
} from "lucide-react";
import { tap } from "@/lib/haptics";
import { useT } from "@/lib/i18n-context";
import type { FeedCategory } from "@/lib/homeFeed";

export type HomeShortcut = "favorites" | "routes" | "discover" | "events" | "deals" | "weather";

const FILTER_TILES: { id: FeedCategory; labelKey: string; Icon: LucideIcon }[] = [
  { id: "popular",      labelKey: "home.cat_popular",    Icon: Star },
  { id: "flower_field", labelKey: "home.cat_fields",     Icon: Flower2 },
  { id: "photo_spot",   labelKey: "home.cat_photo",      Icon: Camera },
  { id: "food",         labelKey: "home.cat_food",       Icon: UtensilsCrossed },
  { id: "attraction",   labelKey: "home.cat_attraction", Icon: FerrisWheel },
  { id: "bike_rental",  labelKey: "home.cat_bike_rental", Icon: Bike },
];

const SHORTCUT_TILES: { id: HomeShortcut; labelKey: string; Icon: LucideIcon; corso?: boolean }[] = [
  { id: "favorites", labelKey: "home.cat_favorites", Icon: Heart },
  { id: "routes",    labelKey: "home.cat_routes",    Icon: Route },
  { id: "discover",  labelKey: "home.cat_discover",  Icon: GalleryHorizontalEnd },
  { id: "events",    labelKey: "home.cat_events",    Icon: Sparkles, corso: true },
  { id: "deals",     labelKey: "home.cat_deals",     Icon: TicketPercent },
  { id: "weather",   labelKey: "home.cat_weather",   Icon: CloudSun },
];

function Tile({ label, active = false, onClick, children, badge, corso = false, pressed }: {
  label: string; active?: boolean; onClick: () => void; children: React.ReactNode;
  badge?: number; corso?: boolean; pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => { tap(); onClick(); }}
      aria-pressed={pressed}
      className="group flex w-[76px] flex-shrink-0 flex-col items-center gap-1.5 rounded-2xl
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className={[
        "relative flex h-16 w-16 items-center justify-center rounded-2xl border-2",
        "transition-[transform,border-color] duration-fast ease-out-soft group-active:scale-[0.94]",
        corso ? "bg-corso-light text-corso" : "bg-primary-subtle text-primary",
        active ? "border-primary shadow-sm" : "border-transparent",
      ].join(" ")}>
        {children}
        {badge != null && badge > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1
                           bg-primary text-on-primary text-[11px] font-bold font-mono ring-2 ring-[var(--color-surface)]">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className={`text-caption leading-tight text-center line-clamp-2 ${active ? "font-bold text-primary" : "text-ink-2"}`}>
        {label}
      </span>
    </button>
  );
}

type Props = {
  active:          FeedCategory;
  onSelect:        (c: FeedCategory) => void;
  onShortcut:      (s: HomeShortcut) => void;
  favoritesCount:  number;
};

export function CategoryGrid({ active, onSelect, onShortcut, favoritesCount }: Props) {
  const { t } = useT();
  return (
    <nav aria-label={t("home.categories")} className="mt-5 overflow-x-auto scrollbar-hide">
      <div className="inline-flex flex-col gap-4 px-5 pt-1.5 pb-1">
        <div className="flex gap-2">
          {FILTER_TILES.map(({ id, labelKey, Icon }) => (
            <Tile key={id} label={t(labelKey)} active={active === id} pressed={active === id} onClick={() => onSelect(id)}>
              <Icon size={28} strokeWidth={1.9} aria-hidden />
            </Tile>
          ))}
        </div>
        <div className="flex gap-2">
          {SHORTCUT_TILES.map(({ id, labelKey, Icon, corso }) => (
            <Tile key={id} label={t(labelKey)} corso={corso} onClick={() => onShortcut(id)}
                  badge={id === "favorites" ? favoritesCount : undefined}>
              <Icon size={28} strokeWidth={1.9} aria-hidden />
            </Tile>
          ))}
        </div>
      </div>
    </nav>
  );
}
