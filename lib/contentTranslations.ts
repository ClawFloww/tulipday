// Vertaalde teksten van plekken en routes (tabellen location_translations en
// route_translations, migratie 20261215000005). Nederlands staat in locations en
// routes zelf; ontbreekt een vertaling, dan blijft de Nederlandse tekst staan.

import type { SupabaseClient } from "@supabase/supabase-js";

const TABLES = {
  location: {
    table:  "location_translations",
    key:    "location_id",
    fields: ["short_description", "full_description", "parking_info", "best_visit_time"],
  },
  route: {
    table:  "route_translations",
    key:    "route_id",
    fields: ["description"],
  },
} as const;

export type ContentKind = keyof typeof TABLES;
export type ContentTexts = Record<string, string | null>;

/** Taalcode voor Open Graph (deelvoorbeelden). */
export const OG_LOCALE: Record<string, string> = {
  nl: "nl_NL", en: "en_US", de: "de_DE", fr: "fr_FR", es: "es_ES", zh: "zh_CN",
};

/** Teksten per id in één taal. Leeg bij Nederlands, een fout of geen vertaling. */
export async function fetchTranslations(
  sb: SupabaseClient, kind: ContentKind, ids: string[], locale: string,
): Promise<Map<string, ContentTexts>> {
  const { table, key, fields } = TABLES[kind];
  const result = new Map<string, ContentTexts>();
  if (locale === "nl" || ids.length === 0) return result;
  const { data } = await sb.from(table).select([key, ...fields].join(",")).eq("locale", locale).in(key, ids);
  for (const row of (data ?? []) as unknown as ContentTexts[]) result.set(row[key] as string, row);
  return result;
}

/**
 * De rij met vertaalde teksten waar die er zijn. `texts` null = nog aan het
 * laden: dan zijn de tekstvelden leeg, zodat er geen Nederlands opflitst.
 */
export function withTranslation<T extends object>(kind: ContentKind, row: T, texts: ContentTexts | null | undefined): T {
  const result = { ...row } as Record<string, unknown>;
  for (const field of TABLES[kind].fields) {
    if (!(field in result)) continue;
    if (texts === null) result[field] = null;
    else if (texts?.[field] && result[field]) result[field] = texts[field];
  }
  return result as T;
}
