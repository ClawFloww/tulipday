import { describe, expect, it } from "vitest";
import {
  PACKAGE_PRICE_CENTS,
  amountCents,
  premiumFirst,
  foundingDiscount,
  interleaveFeatured,
  packageStatus,
} from "@/lib/partnerPackages";

describe("amountCents", () => {
  it("geeft de lijstprijs zonder korting", () => {
    expect(amountCents(PACKAGE_PRICE_CENTS.plus, 0)).toBe(34900);
  });
  it("halveert bij 50% founding-korting", () => {
    expect(amountCents(PACKAGE_PRICE_CENTS.basis, 50)).toBe(7450);
    expect(amountCents(PACKAGE_PRICE_CENTS.premium, 50)).toBe(34950);
  });
  it("rondt af op hele centen", () => {
    expect(amountCents(14900, 33)).toBe(9983);
  });
  it("is nul bij 100% korting", () => {
    expect(amountCents(69900, 100)).toBe(0);
  });
});

describe("foundingDiscount", () => {
  it("geeft 50% in 2027", () => expect(foundingDiscount(2027)).toBe(50));
  it("geeft geen korting vanaf 2028", () => expect(foundingDiscount(2028)).toBe(0));
});

describe("packageStatus", () => {
  const sub = { paid_at: "2027-02-01T10:00:00Z", starts_at: "2027-03-18", ends_at: "2027-05-09" };

  it("is actief op de eerste en laatste dag", () => {
    expect(packageStatus(sub, new Date("2027-03-17T23:30:00Z"))).toBe("active"); // 18 maart 00:30 NL
    expect(packageStatus(sub, new Date("2027-05-09T21:30:00Z"))).toBe("active"); // 9 mei 23:30 NL
  });
  it("is verlopen na de laatste dag", () => {
    expect(packageStatus(sub, new Date("2027-05-09T22:30:00Z"))).toBe("expired"); // 10 mei 00:30 NL
  });
  it("is nog niet begonnen vóór de startdatum", () => {
    expect(packageStatus(sub, new Date("2027-03-17T12:00:00Z"))).toBe("upcoming");
  });
  it("wacht op betaling zonder paid_at", () => {
    expect(packageStatus({ ...sub, paid_at: null }, new Date("2027-04-01T12:00:00Z"))).toBe("unpaid");
  });
  it("is verlopen, ook als hij nooit betaald is", () => {
    expect(packageStatus({ ...sub, paid_at: null }, new Date("2027-06-01T12:00:00Z"))).toBe("expired");
  });
});

describe("interleaveFeatured", () => {
  const cards = Array.from({ length: 20 }, (_, i) => ({ id: `c${i}` }));
  const featured = [{ id: "p1" }, { id: "p2" }, { id: "p3" }, { id: "p4" }];

  it("zet na elke 8 gewone kaarten één partnerkaart", () => {
    const out = interleaveFeatured(cards, featured);
    expect(out.map((c) => c.id).slice(0, 9)).toEqual(["c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "p1"]);
    expect(out[17].id).toBe("p2");
    expect(out.filter((c) => c.featured)).toHaveLength(2);
  });
  it("toont elke partner maar één keer en nooit twee partnerkaarten op een rij", () => {
    const out = interleaveFeatured(cards, featured);
    const ids = out.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    out.forEach((c, i) => { if (c.featured && i > 0) expect(out[i - 1].featured).toBe(false); });
  });
  it("haalt een partnerplek uit de gewone kaarten", () => {
    const out = interleaveFeatured([{ id: "p1" }, ...cards.slice(0, 8)], [{ id: "p1" }]);
    expect(out.filter((c) => c.id === "p1")).toEqual([{ id: "p1", featured: true }]);
  });
  it("stopt als de partners op zijn", () => {
    expect(interleaveFeatured(cards, []).every((c) => !c.featured)).toBe(true);
  });
});

describe("premiumFirst", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  const tiers: Record<string, "basis" | "plus" | "premium"> = { b: "plus", c: "premium", d: "premium" };

  it("zet Premium bovenaan en houdt de rest op volgorde", () => {
    expect(premiumFirst(items, (id) => tiers[id]).map((i) => i.id)).toEqual(["c", "d", "a", "b"]);
  });
  it("laat de lijst ongemoeid zonder Premium", () => {
    expect(premiumFirst(items, () => undefined)).toBe(items);
  });
});
