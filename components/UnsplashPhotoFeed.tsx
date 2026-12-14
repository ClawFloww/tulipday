"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { fetchUnsplashPhotos, UnsplashPhoto } from "@/lib/unsplash";
import { PhotoCredit } from "@/components/ui/PhotoCredit";

// Module-level cache to avoid repeat fetches
const cache = new Map<string, UnsplashPhoto[]>();

interface Props {
  locationId:   string;
  locationName: string;
}

export default function UnsplashPhotoFeed({ locationId, locationName }: Props) {
  const [photos, setPhotos] = useState<UnsplashPhoto[] | null>(null);

  useEffect(() => {
    const cached = cache.get(locationId);
    if (cached) {
      setPhotos(cached);
      return;
    }

    let alive = true;
    fetchUnsplashPhotos(locationId).then((results) => {
      if (results.length > 0) cache.set(locationId, results);
      if (alive) setPhotos(results);
    });
    return () => { alive = false; };
  }, [locationId]);

  // Loading state
  if (photos === null) {
    return (
      <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex-shrink-0 w-40 h-[120px] rounded-xl bg-surface-3 animate-pulse"
          />
        ))}
      </div>
    );
  }

  // Empty / error state
  if (photos.length === 0) return null;

  return (
    <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
      {photos.map((photo) => (
        <div key={photo.id} className="flex-shrink-0 w-40">
          <a
            href={`${photo.photoLink}?utm_source=tulipday&utm_medium=referral`}
            target="_blank"
            rel="noopener noreferrer"
            className="relative block h-[120px] rounded-xl overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            {/* unoptimized: Unsplash eist dat de foto direct van hun server komt */}
            <Image
              src={photo.thumbUrl}
              alt={photo.altDescription || locationName}
              fill
              unoptimized
              className="object-cover"
            />
          </a>
          <PhotoCredit name={photo.photographerName} url={photo.photographerLink} className="mt-1.5" />
        </div>
      ))}
    </div>
  );
}
