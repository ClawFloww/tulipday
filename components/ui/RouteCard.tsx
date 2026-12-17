"use client";

import Image from "next/image";
import { Route } from "@/lib/types";
import { Clock, Bike, Car, Footprints, Camera, Users } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { formatDuration, formatKm } from "@/lib/routeLabels";
import { unsplashLoader } from "@/lib/unsplash";
import { PhotoCredit } from "@/components/ui/PhotoCredit";

const ROUTE_ICON: Record<string, React.ReactNode> = {
  bike:   <Bike       size={11} />,
  car:    <Car        size={11} />,
  walk:   <Footprints size={11} />,
  photo:  <Camera     size={11} />,
  family: <Users      size={11} />,
};

export function RouteCard({ route, onClick }: { route: Route; onClick?: () => void }) {
  const { t, locale } = useT();
  const fallback = "/images/route-fallback.jpg";
  const type = route.route_type;

  return (
    <button
      onClick={onClick}
      className="flex flex-col flex-shrink-0 w-56 rounded-2xl overflow-hidden bg-surface-2 shadow-card
                 border border-line text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
                 hover:shadow-card-hover hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
    >
      <div className="relative h-[200px] w-full flex-shrink-0 overflow-hidden">
        <Image src={route.cover_image_url ?? fallback} loader={unsplashLoader(route.cover_image_url ?? fallback)} alt={route.title ?? "Route"} fill className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        {type && (
          <div className="absolute bottom-2 left-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-caption font-bold text-ink shadow-sm">
              {ROUTE_ICON[type]} {t(`route_type.${type}`)}
            </span>
          </div>
        )}
      </div>

      <div className="px-3 pt-2.5 pb-3 space-y-1.5">
        <h3 className="text-body font-bold leading-tight line-clamp-2 text-ink"
            >
          {route.title}
        </h3>
        <div className="flex items-center gap-3 text-caption text-ink-3"
             >
          {route.distance_km != null && <span className="font-medium">{formatKm(route.distance_km, locale)}</span>}
          {route.duration_minutes != null && (
            <span className="flex items-center gap-0.5">
              <Clock size={10} /> {formatDuration(route.duration_minutes, t)}
            </span>
          )}
        </div>
        {route.cover_image_url && route.image_credit_name && route.image_credit_url && (
          <PhotoCredit name={route.image_credit_name} url={route.image_credit_url} linked={false} />
        )}
        {route.attribution && (
          <p className="text-caption font-normal truncate text-ink-3">
            {route.attribution}
          </p>
        )}
      </div>
    </button>
  );
}
