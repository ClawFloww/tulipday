"use client";

import { useCallback, useEffect, useState } from "react";

import { fetchTranslations, withTranslation, type ContentKind, type ContentTexts } from "@/lib/contentTranslations";
import { useT } from "@/lib/i18n-context";
import { supabase } from "@/lib/supabase";

/**
 * Haalt de vertaalde teksten voor deze ids op en geeft een functie terug die een
 * plek of route in de taal van de gebruiker zet (zie withTranslation).
 */
export function useTranslated(kind: ContentKind, ids: string[]) {
  const { locale } = useT();
  const request = `${locale}:${ids.join(",")}`;
  const [loaded, setLoaded] = useState<{ request: string; texts: Map<string, ContentTexts> } | null>(null);

  useEffect(() => {
    const list = request.slice(request.indexOf(":") + 1);
    if (locale === "nl" || !list) return;
    let active = true;
    fetchTranslations(supabase, kind, list.split(","), locale)
      .catch(() => new Map<string, ContentTexts>())
      .then((texts) => { if (active) setLoaded({ request, texts }); });
    return () => { active = false; };
  }, [kind, locale, request]);

  return useCallback(<T extends { id: string }>(row: T): T => {
    if (locale === "nl") return row;
    return withTranslation(kind, row, loaded?.request === request ? loaded.texts.get(row.id) : null);
  }, [kind, locale, request, loaded]);
}
