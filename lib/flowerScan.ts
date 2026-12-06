// Bloemenscanner: soortsleutels en controle van het AI-antwoord.
// Bij een bollenbloem komen de weetjes uit messages/*.json (scan.bulb.<key>),
// nooit van de AI; bij andere bloemen tonen we de AI-weetjes.

export const BULB_KEYS = [
  "tulip", "hyacinth", "daffodil", "crocus", "muscari", "iris",
  "fritillaria", "allium", "lily", "dahlia", "anemone",
] as const;

export type BulbKey = typeof BULB_KEYS[number];
export type ScanConfidence = "low" | "medium" | "high";

export type ScanResult = {
  isFlower: boolean;
  bulbKey: BulbKey | null;
  commonName: string;
  scientificName: string | null;
  confidence: ScanConfidence;
  facts: string[];
};

const CONFIDENCES: readonly ScanConfidence[] = ["low", "medium", "high"];
const MAX_FACTS = 3;

function toBulbKey(value: unknown): BulbKey | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  return (BULB_KEYS as readonly string[]).includes(key) ? (key as BulbKey) : null;
}

/** Leest het (vrije-tekst) antwoord van de AI; null als het niet klopt. */
export function parseScanResult(raw: string): ScanResult | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;

  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    if (!parsed || typeof parsed !== "object") return null;
    data = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (typeof data.isFlower !== "boolean") return null;
  if (typeof data.commonName !== "string" || !data.commonName.trim()) return null;
  if (!CONFIDENCES.includes(data.confidence as ScanConfidence)) return null;

  const bulbKey = toBulbKey(data.bulbKey);
  const facts = bulbKey || !Array.isArray(data.facts)
    ? []
    : data.facts
        .filter((f): f is string => typeof f === "string" && f.trim() !== "")
        .slice(0, MAX_FACTS);

  return {
    isFlower: data.isFlower,
    bulbKey,
    commonName: data.commonName.trim(),
    scientificName: typeof data.scientificName === "string" && data.scientificName.trim()
      ? data.scientificName.trim()
      : null,
    confidence: data.confidence as ScanConfidence,
    facts,
  };
}
