/**
 * Tests voor de pagina Mijn bloemen.
 *
 * Kritiekheid: MIDDEL
 * - Laden mislukt (offline) mag er niet uitzien als "nog niets gevonden".
 */

import { describe, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";

const fetchFinds = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock("@/lib/i18n-context", () => ({ useT: () => ({ t: (key: string) => key, locale: "nl" }) }));
vi.mock("@/lib/flowerFinds", async () => {
  const actual = await vi.importActual<typeof import("@/lib/flowerFinds")>("@/lib/flowerFinds");
  return { ...actual, fetchFinds, findPhotos: () => ({}) };
});
vi.mock("@/lib/flowerScan", () => ({
  BULB_KEYS: ["tulip", "hyacinth", "daffodil", "crocus", "muscari", "iris",
    "fritillaria", "allium", "lily", "dahlia", "anemone"],
  fetchBloomingFields: () => Promise.resolve([]),
}));
vi.mock("@/components/scan/FlowerScanSheet", () => ({ FlowerScanSheet: () => null }));
vi.mock("@/components/scan/CollectionGrid", () => ({ CollectionGrid: () => <p>grid</p> }));

import CollectionPage from "@/app/[locale]/collection/page";

describe("CollectionPage", () => {
  it("toont bij een laadfout een foutmelding met opnieuw proberen", async () => {
    fetchFinds.mockResolvedValueOnce(null).mockResolvedValueOnce([]);
    await act(async () => { render(<CollectionPage />); });
    expect(screen.getByText("scan.collection_error")).toBeTruthy();
    expect(screen.queryByText("grid")).toBeNull();
    await act(async () => { fireEvent.click(screen.getByText("common.retry")); });
    expect(screen.getByText("grid")).toBeTruthy();
  });
});
