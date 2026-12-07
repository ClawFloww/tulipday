/**
 * Tests voor de teksten van de bloemenscanner in alle 6 talen.
 *
 * Kritiekheid: MIDDEL
 * - Een ontbrekende sleutel toont een kale sleutelnaam in de app.
 * - Bollenbloemen tonen altijd precies 3 eigen weetjes.
 */

import { describe, it, expect } from "vitest";
import { BULB_KEYS } from "@/lib/flowerScan";
import nl from "@/messages/nl.json";
import en from "@/messages/en.json";
import de from "@/messages/de.json";
import fr from "@/messages/fr.json";
import es from "@/messages/es.json";
import zh from "@/messages/zh.json";

type Messages = Record<string, unknown>;
const LOCALES: Record<string, Messages> = { nl, en, de, fr, es, zh };

const UI_KEYS = [
  "open", "title", "intro", "pick_camera", "pick_gallery", "scanning", "did_you_know",
  "looks_like", "confidence.low", "confidence.medium", "confidence.high", "ai_facts",
  "blooming_now", "navigate", "again", "none", "limit", "error", "invalid_image",
  // Mijn bloemen, bloei melden en delen
  "collection_added", "collection_new", "collection_title", "collection_count", "collection_others",
  "collection_blooming_at", "collection_empty", "milestone_1", "milestone_5", "milestone_11",
  "report_title", "report_near", "report_none", "share", "share_error",
  "collection_error", "share_downloaded", "share_unavailable",
];

// Geen emoji (design system)
const EMOJI = new RegExp("\\p{Extended_Pictographic}", "u");

function get(obj: Messages, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Messages)[k] : undefined), obj);
}

describe.each(Object.entries(LOCALES))("teksten bloemenscanner (%s)", (_locale, messages) => {
  it.each(UI_KEYS)("heeft scan.%s", (key) => {
    const value = get(messages, `scan.${key}`);
    expect(typeof value === "string" && value.trim() !== "").toBe(true);
    expect(EMOJI.test(String(value))).toBe(false);
  });

  it("noemt Mijn bloemen in de privacytekst", () => {
    expect(String(get(messages, "settings.privacy_p4"))).toContain(String(get(messages, "scan.collection_title")));
  });

  it.each([...BULB_KEYS])("heeft naam, Latijnse naam en 3 weetjes voor %s", (key) => {
    expect(typeof get(messages, `flower.${key}`)).toBe("string");
    expect(typeof get(messages, `scan.bulb.${key}.latin`)).toBe("string");
    const facts = get(messages, `scan.bulb.${key}.facts`);
    expect(Array.isArray(facts) && facts.length === 3 && facts.every((f) => typeof f === "string" && f.trim() !== "")).toBe(true);
  });
});

describe("feitelijke weetjes (nl)", () => {
  it("noemt narcissen niet de allervroegste bloeiers (krokussen zijn eerder)", () => {
    expect(String(get(nl, "scan.bulb.daffodil.facts.0"))).not.toContain("zijn de vroegste");
  });

  it("overdrijft het aantal bloemetjes van sierui niet", () => {
    expect(String(get(nl, "scan.bulb.allium.facts.1"))).toContain("tientallen tot honderden");
  });
});
