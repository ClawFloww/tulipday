// Prompt en uitvoerschema voor de bloemenscanner (alleen server-side gebruikt).

import { BULB_KEYS } from "@/lib/flowerScan";

const LANGUAGE: Record<string, string> = {
  nl: "Dutch", en: "English", de: "German", fr: "French", es: "Spanish", zh: "Simplified Chinese",
};

/** JSON-schema voor output_config.format; "other" = geen bollenbloem uit de lijst. */
export const SCAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["isFlower", "bulbKey", "commonName", "scientificName", "confidence", "facts"],
  properties: {
    isFlower: { type: "boolean" },
    bulbKey: { type: "string", enum: [...BULB_KEYS, "other"] },
    commonName: { type: "string" },
    scientificName: { type: "string" },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
    facts: { type: "array", items: { type: "string" } },
  },
} as const;

export function buildScanPrompt(locale: string): string {
  const language = LANGUAGE[locale] ?? LANGUAGE.en;
  return [
    "Identify the flower in this photo, taken by a tourist in the Dutch bulb region.",
    `Bulb flowers to recognise: ${BULB_KEYS.join(", ")}. Set bulbKey to one of these if the main flower is that kind (muscari = grape hyacinth, fritillaria includes snake's head and crown imperial, allium = ornamental onion); otherwise "other".`,
    "isFlower: false if there is no flower in the photo; commonName is then a two-word description of what you do see.",
    `commonName: the everyday name in ${language}. scientificName: genus or species in Latin, or an empty string if unsure.`,
    "confidence: how sure you are of the identification (low, medium, high). Use low when the photo is unclear.",
    `facts: only when bulbKey is "other" and isFlower is true, give 2 or 3 surprising, accurate facts in ${language}, each at most 25 words. Otherwise an empty array.`,
    "Never give medical, edibility or toxicity advice. No emoji.",
  ].join("\n");
}
