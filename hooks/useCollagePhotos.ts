"use client";

// Goedgekeurde gebruikersfoto's voor de fotocollage op de homepagina:
// één batch-fetch voor alle getoonde locaties, max. 2 per locatie.

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const PER_LOCATION = 2;

export function useCollagePhotos(locationIds: string[]): Map<string, string[]> {
  const [photos, setPhotos] = useState<Map<string, string[]>>(new Map());
  const key = locationIds.join(",");

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    supabase
      .from("location_photos")
      .select("location_id, public_url")
      .in("location_id", key.split(","))
      .eq("status", "approved")
      .not("public_url", "is", null)
      .order("uploaded_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const map = new Map<string, string[]>();
        for (const row of data as { location_id: string; public_url: string }[]) {
          const list = map.get(row.location_id) ?? [];
          if (list.length < PER_LOCATION) map.set(row.location_id, [...list, row.public_url]);
        }
        setPhotos(map);
      });
    return () => { cancelled = true; };
  }, [key]);

  return photos;
}
