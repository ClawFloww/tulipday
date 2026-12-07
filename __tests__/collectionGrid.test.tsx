/**
 * Tests voor CollectionGrid (Mijn bloemen).
 *
 * Kritiekheid: LAAG
 * - Altijd 11 kaarten; gevonden soorten met datum, ontbrekende met waar ze bloeien.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span data-img={alt} /> }));
vi.mock("@/lib/i18n-context", () => ({
  useT: () => ({
    t: (key: string, vars?: Record<string, string | number>) =>
      vars ? `${key}:${Object.values(vars).join("/")}` : key,
    locale: "nl",
  }),
}));

import { CollectionGrid } from "@/components/scan/CollectionGrid";
import { summarize } from "@/lib/flowerFinds";
import type { FlowerFind } from "@/lib/flowerFinds";

const find = (over: Partial<FlowerFind>): FlowerFind =>
  ({ bulbKey: null, commonName: "x", locationId: null, foundAt: "2027-04-12T10:00:00Z", ...over });

describe("CollectionGrid", () => {
  it("toont 11 kaarten met de teller", () => {
    render(<CollectionGrid collection={summarize([find({ bulbKey: "tulip" })])} photos={{}} blooming={{}} onScan={() => {}} />);
    expect(screen.getAllByRole("listitem", { name: /flower\./ })).toHaveLength(11);
    expect(screen.getByText("scan.collection_count:1/11")).toBeTruthy();
  });

  it("toont bij een gevonden soort de naam en datum, bij een ontbrekende waar hij bloeit", () => {
    render(
      <CollectionGrid
        collection={summarize([find({ bulbKey: "tulip" })])}
        photos={{ tulip: "data:image/jpeg;base64,x" }}
        blooming={{ hyacinth: "Veld Hillegom" }}
        onScan={() => {}}
      />,
    );
    const tulip = screen.getByRole("listitem", { name: "flower.tulip" });
    expect(tulip.textContent).toContain("12 april 2027");
    expect(screen.getByText("scan.collection_blooming_at:Veld Hillegom")).toBeTruthy();
  });

  it("toont andere vondsten één keer", () => {
    render(
      <CollectionGrid
        collection={summarize([find({ commonName: "Roos" }), find({ commonName: "roos", foundAt: "2027-04-13T00:00:00Z" })])}
        photos={{}} blooming={{}} onScan={() => {}}
      />,
    );
    expect(screen.getByText("scan.collection_others")).toBeTruthy();
    expect(screen.getAllByText(/^roos$/i)).toHaveLength(1);
  });

  it("toont een lege staat met een knop naar de scanner", () => {
    const onScan = vi.fn();
    render(<CollectionGrid collection={summarize([])} photos={{}} blooming={{}} onScan={onScan} />);
    fireEvent.click(screen.getByText("scan.open"));
    expect(onScan).toHaveBeenCalled();
  });
});
