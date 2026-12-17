// Waarden uit Supabase die in het Nederlands zijn opgeslagen, met hun
// vertaalsleutel. Onbekende waarden tonen we zoals ze zijn.

type T = (key: string, params?: Record<string, string | number>) => string;

// routes.activity → route_type.<key>_route
const ACTIVITY_KEY: Record<string, string> = {
  "Fietsroute":        "bike",
  "Wandelroute":       "walk",
  "Mountainbikeroute": "mtb",
  "E-Step Route":      "estep",
};

// routes.difficulty → difficulty.<key>
const DIFFICULTY_KEY: Record<string, string> = {
  "Makkelijk":      "easy",
  "Gemiddeld":      "medium",
  "Moeilijk":       "hard",
  "Zeer uitdagend": "very_hard",
};

// locations.flower_type (komma-gescheiden, Nederlands of Engels) → flower.<key>
const FLOWER_KEY: Record<string, string> = {
  tulp: "tulip", tulpen: "tulip", tulip: "tulip", tulips: "tulip",
  hyacint: "hyacinth", hyacinten: "hyacinth", hyacinth: "hyacinth", hyacinths: "hyacinth",
  narcis: "daffodil", narcissen: "daffodil", daffodil: "daffodil", daffodils: "daffodil",
  krokus: "crocus", krokussen: "crocus", crocus: "crocus", crocuses: "crocus",
  lelie: "lily", lelies: "lily", lily: "lily", lilies: "lily",
  dahlia: "dahlia", "dahlia's": "dahlia", dahlias: "dahlia",
  iris: "iris", irissen: "iris",
  "blauw druifje": "muscari", "blauwe druifjes": "muscari", muscari: "muscari", "grape hyacinth": "muscari",
  kievitsbloem: "fritillaria", keizerskroon: "fritillaria", fritillaria: "fritillaria",
  sierui: "allium", allium: "allium",
  anemoon: "anemone", anemonen: "anemone", anemone: "anemone", anemones: "anemone",
  gemengd: "mixed", mixed: "mixed",
};

/** Bloemsleutels in een flower_type-waarde (komma-gescheiden), zonder dubbele. */
export function flowerKeysOf(value: string | null): string[] {
  const keys = (value ?? "")
    .split(",")
    .map((s) => FLOWER_KEY[s.trim().toLowerCase()])
    .filter((k): k is string => Boolean(k));
  return Array.from(new Set(keys));
}

export function activityLabel(value: string, t: T): string {
  const key = ACTIVITY_KEY[value];
  return key ? t(`route_type.${key}_route`) : value;
}

export function difficultyLabel(value: string, t: T): string {
  const key = DIFFICULTY_KEY[value];
  return key ? t(`difficulty.${key}`) : value;
}

export function flowerLabels(value: string | null, t: T): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const key = FLOWER_KEY[s.toLowerCase()];
      return key ? t(`flower.${key}`) : s.charAt(0).toUpperCase() + s.slice(1);
    });
}

/** "17 km" of "87,3 km", met het decimaalteken van de taal */
export function formatKm(km: number, locale: string): string {
  return `${km.toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
}

/** "350 m" of "2,4 km" */
export function formatDistance(m: number, locale: string): string {
  return m < 1000 ? `${Math.round(m)} m` : formatKm(m / 1000, locale);
}

/** "45 min", "2 u", "1 u 36 min" (per taal) */
export function formatDuration(minutes: number, t: T): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60), m = total % 60;
  if (h === 0) return t("common.duration_min", { m });
  return m === 0 ? t("common.duration_h", { h }) : t("common.duration_hm", { h, m });
}
