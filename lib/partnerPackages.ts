import { amsterdamDate } from "@/lib/season";

// Partnerpakketten per seizoen (tabel partner_subscriptions, migratie
// 20261209000000). Partners betalen per factuur buiten de app; hier staan
// alleen de prijzen en de regels voor status en weergave.

export type PackageTier = "basis" | "plus" | "premium";

export const PACKAGE_TIERS: PackageTier[] = ["basis", "plus", "premium"];

/** Lijstprijs per seizoen, in centen. */
export const PACKAGE_PRICE_CENTS: Record<PackageTier, number> = {
  basis:   14900,
  plus:    34900,
  premium: 69900,
};

/** Founding partners: 50% korting, alleen in seizoen 2027. */
export const FOUNDING_DISCOUNT_PERCENT = 50;
const FOUNDING_SEASON = 2027;

export function foundingDiscount(seasonYear: number): number {
  return seasonYear === FOUNDING_SEASON ? FOUNDING_DISCOUNT_PERCENT : 0;
}

/** Zelfde berekening als de generated column amount_cents in de database. */
export function amountCents(listPriceCents: number, discountPercent: number): number {
  return Math.round((listPriceCents * (100 - discountPercent)) / 100);
}

/** Hoger = belangrijker; voor sorteren en "hoogste pakket telt". */
export const TIER_RANK: Record<PackageTier, number> = { basis: 1, plus: 2, premium: 3 };

export function isPackageTier(value: unknown): value is PackageTier {
  return value === "basis" || value === "plus" || value === "premium";
}

export type PackageStatus = "active" | "unpaid" | "upcoming" | "expired";

/** Status op een moment; datums zijn Amsterdamse kalenderdagen, grenzen inclusief. */
export function packageStatus(
  sub: { paid_at: string | null; starts_at: string; ends_at: string },
  at: Date = new Date(),
): PackageStatus {
  const today = amsterdamDate(at);
  if (today > sub.ends_at) return "expired";
  if (!sub.paid_at) return "unpaid";
  if (today < sub.starts_at) return "upcoming";
  return "active";
}

/**
 * Voegt uitgelichte partnerkaarten in de veegfeed: na elke `every` gewone
 * kaarten één partnerkaart, elke partner maar één keer. Een partnerplek die
 * ook gewoon in de feed zit, verschijnt alleen als partnerkaart.
 */
export function interleaveFeatured<T extends { id: string }>(
  cards: T[],
  featured: T[],
  every = 8,
): Array<T & { featured: boolean }> {
  const featuredIds = new Set(featured.map((f) => f.id));
  const regular = cards.filter((c) => !featuredIds.has(c.id));
  const queue = [...featured];
  const out: Array<T & { featured: boolean }> = [];
  regular.forEach((card, i) => {
    out.push({ ...card, featured: false });
    if ((i + 1) % every === 0 && queue.length > 0) out.push({ ...queue.shift()!, featured: true });
  });
  return out;
}

/** Premium-partners bovenaan; verder blijft de volgorde (bijv. op afstand) gelijk. */
export function premiumFirst<T extends { id: string }>(
  items: T[],
  tierOf: (id: string) => PackageTier | undefined,
): T[] {
  const top = items.filter((i) => tierOf(i.id) === "premium");
  if (top.length === 0) return items;
  return [...top, ...items.filter((i) => tierOf(i.id) !== "premium")];
}
