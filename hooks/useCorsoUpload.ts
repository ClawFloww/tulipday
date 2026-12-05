// useCorsoUpload — comprimeer, upload naar Storage en meld de foto aan via
// /api/corso/photos. Die route schrijft met de service role en zet de foto
// altijd op 'pending'; hij verschijnt in de feed na goedkeuring in admin.

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/links";
import { compressImage } from "@/utils/compressImage";

interface UploadParams {
  file:      File;
  caption?:  string;
  location?: string;   // stop_naam / locatie-chip
}

export function useCorsoUpload() {
  const [progress,    setProgress]    = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error,       setError]       = useState<string | null>(null);

  const upload = useCallback(async ({
    file, caption, location,
  }: UploadParams): Promise<boolean> => {
    setIsUploading(true);
    setError(null);
    setProgress(0);

    try {
      // ── Stap 1: Comprimeer (0 → 40%) ──
      setProgress(10);
      const compressed = await compressImage(file, 1200, 0.85);
      setProgress(40);

      // ── Stap 2: Upload naar Storage (40 → 85%) ──
      const filename = `corso_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
      const path     = `corso/${filename}`;

      const { error: storageError } = await supabase.storage
        .from("location-images")
        .upload(path, compressed, { contentType: "image/jpeg", upsert: false });

      if (storageError) throw storageError;
      setProgress(85);

      // ── Stap 3: Haal publieke URL op (85 → 90%) ──
      const { data: urlData } = supabase.storage
        .from("location-images")
        .getPublicUrl(path);
      setProgress(90);

      // ── Stap 4: Meld de foto aan ter moderatie (90 → 100%) ──
      const res = await fetch(apiUrl("/api/corso/photos"), {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          image_url: urlData.publicUrl,
          caption:   caption?.trim() || null,
          stop_naam: location ?? null,
          stop_id:   location ?? "onbekend",
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      setProgress(100);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload mislukt";
      setError(msg);
      return false;
    } finally {
      setIsUploading(false);
    }
  }, []);

  return { upload, progress, isUploading, error };
}
