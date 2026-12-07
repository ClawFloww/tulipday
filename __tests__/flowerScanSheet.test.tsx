/**
 * Tests voor FlowerScanSheet (bloemenscanner).
 *
 * Kritiekheid: MIDDEL
 * - Een scan die nog loopt als de sheet sluit, mag daarna geen oud resultaat tonen.
 * - Opslaan in Mijn bloemen mag het resultaat nooit breken.
 * - Bloei melden alleen in het seizoen, bij een bollenbloem en bij een veld.
 */

import { beforeEach, describe, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import type { ScanOutcome, ScanResult } from "@/lib/flowerScan";
import type { FlowerFind } from "@/lib/flowerFinds";

const m = vi.hoisted(() => ({
  scan: vi.fn(),
  nearestField: vi.fn(),
  fetchFinds: vi.fn(),
  recordFind: vi.fn(),
  saveFindPhoto: vi.fn(),
  reportBloom: vi.fn(),
  inSeason: true,
  drawShareCard: vi.fn(),
  shareOrDownload: vi.fn(),
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
  native: false,
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => m.native } }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/lib/i18n-context", () => ({
  useT: () => ({
    t: (key: string, vars?: Record<string, string | number>) =>
      vars ? `${key}:${Object.values(vars).join("/")}` : key,
    locale: "nl",
  }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/haptics", () => ({ success: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({ toast: m.toast }));
vi.mock("@/components/ui/BottomSheet", () => ({
  BottomSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}));
vi.mock("@/lib/flowerScan", () => ({
  BULB_KEYS: ["tulip", "hyacinth", "daffodil", "crocus", "muscari", "iris",
    "fritillaria", "allium", "lily", "dahlia", "anemone"],
  scanFlower: m.scan,
  fetchBloomingFields: () => Promise.resolve([]),
  nearestField: m.nearestField,
}));
vi.mock("@/lib/flowerFinds", async () => {
  const actual = await vi.importActual<typeof import("@/lib/flowerFinds")>("@/lib/flowerFinds");
  return {
    summarize: actual.summarize,
    milestoneReached: actual.milestoneReached,
    fetchFinds: m.fetchFinds,
    recordFind: m.recordFind,
    saveFindPhoto: m.saveFindPhoto,
  };
});
vi.mock("@/lib/bloomStatus", async () => {
  const actual = await vi.importActual<typeof import("@/lib/bloomStatus")>("@/lib/bloomStatus");
  return { ...actual, isBloomSeason: () => m.inSeason, reportBloom: m.reportBloom };
});
vi.mock("@/lib/shareCard", () => ({ drawShareCard: m.drawShareCard, shareOrDownload: m.shareOrDownload }));

import { FlowerScanSheet } from "@/components/scan/FlowerScanSheet";

const tulip: ScanResult = {
  isFlower: true, bulbKey: "tulip", commonName: "Tulp", scientificName: "Tulipa", confidence: "high", facts: [],
};
const rose: ScanResult = { ...tulip, bulbKey: null, commonName: "Roos", scientificName: null, facts: ["f"] };
const field = { id: "veld1", title: "Veld bij Lisse", distanceM: 80 };
const found = (keys: string[]): FlowerFind[] =>
  keys.map((k, i) => ({ bulbKey: k as FlowerFind["bulbKey"], commonName: k, locationId: null, foundAt: `2027-04-0${i + 1}T00:00:00Z` }));

function grantLocation(granted: boolean) {
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: () => Promise.resolve({ state: granted ? "granted" : "prompt" }) },
  });
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 52.27, longitude: 4.55 } }) },
  });
}

async function scanWith(result: ScanResult, onCollected?: () => void) {
  m.scan.mockResolvedValue({ ok: true, result } satisfies ScanOutcome);
  const view = render(<FlowerScanSheet open onClose={() => {}} onCollected={onCollected} />);
  const input = view.container.querySelectorAll<HTMLInputElement>("input[type=file]")[1];
  await act(async () => {
    fireEvent.change(input, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
  });
  return view;
}

beforeEach(() => {
  globalThis.URL.createObjectURL = () => "blob:x";
  globalThis.URL.revokeObjectURL = () => {};
  m.inSeason = true;
  m.native = false;
  m.nearestField.mockReset().mockResolvedValue(field);
  m.fetchFinds.mockReset().mockResolvedValue(found(["crocus", "iris", "lily", "dahlia"]));
  m.recordFind.mockReset().mockResolvedValue(true);
  m.saveFindPhoto.mockReset().mockResolvedValue(undefined);
  m.reportBloom.mockReset().mockResolvedValue("ok");
  m.drawShareCard.mockReset().mockResolvedValue(new Blob(["card"]));
  m.shareOrDownload.mockReset().mockResolvedValue("shared");
  Object.values(m.toast).forEach((f) => f.mockReset());
  grantLocation(true);
});

describe("FlowerScanSheet", () => {
  it("toont geen oud resultaat na sluiten en heropenen tijdens een scan", async () => {
    let resolveScan: (o: ScanOutcome) => void = () => {};
    m.scan.mockReturnValue(new Promise<ScanOutcome>((r) => { resolveScan = r; }));
    const { rerender, container } = render(<FlowerScanSheet open onClose={() => {}} />);

    const input = container.querySelectorAll<HTMLInputElement>("input[type=file]")[1];
    fireEvent.change(input, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    expect(screen.getByText("scan.scanning")).toBeTruthy();

    rerender(<FlowerScanSheet open={false} onClose={() => {}} />);
    rerender(<FlowerScanSheet open onClose={() => {}} />);

    await act(async () => { resolveScan({ ok: true, result: rose }); });

    expect(screen.getByText("scan.intro")).toBeTruthy();
    expect(screen.queryByText("Roos")).toBeNull();
  });

  it("slaat een nieuwe soort op met het veld en meldt de teller en de mijlpaal", async () => {
    await scanWith(tulip);
    expect(m.recordFind).toHaveBeenCalledWith(tulip, "veld1");
    expect(m.saveFindPhoto).toHaveBeenCalledWith("tulip", expect.any(File));
    expect(screen.getByText("scan.collection_new:5/11")).toBeTruthy();
    expect(m.toast.success).toHaveBeenCalledWith("scan.milestone_5");
  });

  it("geeft geen mijlpaal opnieuw bij een soort die je al had", async () => {
    m.fetchFinds.mockResolvedValue(found(["tulip", "iris", "lily", "dahlia", "anemone"]));
    await scanWith(tulip);
    expect(screen.getByText("scan.collection_added:5/11")).toBeTruthy();
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("laat het resultaat staan als opslaan mislukt", async () => {
    m.recordFind.mockResolvedValue(false);
    await scanWith(tulip);
    expect(screen.getByText("flower.tulip")).toBeTruthy();
    expect(screen.queryByText(/scan\.collection_/)).toBeNull();
  });

  it("vraagt in het seizoen bij een veld naar de bloei en meldt die", async () => {
    await scanWith(tulip);
    expect(screen.getByText("scan.report_title:Veld bij Lisse")).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByText("bloom.peak")); });
    expect(m.reportBloom).toHaveBeenCalledWith("veld1", "peak");
    expect(m.toast.success).toHaveBeenCalledWith("navigation.bloom_thanks");
    expect(screen.queryByText("scan.report_title:Veld bij Lisse")).toBeNull();
  });

  it("vraagt niet naar de bloei buiten het seizoen of bij een andere bloem", async () => {
    m.inSeason = false;
    const first = await scanWith(tulip);
    expect(screen.queryByText(/scan\.report_/)).toBeNull();
    first.unmount();
    m.inSeason = true;
    await scanWith(rose);
    expect(screen.queryByText(/scan\.report_/)).toBeNull();
  });

  it("biedt zonder locatietoestemming een knop om het veld te zoeken", async () => {
    grantLocation(false);
    await scanWith(tulip);
    expect(m.nearestField).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByText("scan.report_near")); });
    expect(m.nearestField).toHaveBeenCalled();
    expect(screen.getByText("scan.report_title:Veld bij Lisse")).toBeTruthy();
  });

  it("tekent de deelkaart vooraf, zodat de tik direct het deelmenu opent", async () => {
    await scanWith(tulip);
    expect(m.drawShareCard).toHaveBeenCalledWith(expect.any(File), expect.objectContaining({
      name: "flower.tulip", place: "Veld bij Lisse",
    }));
    await act(async () => { fireEvent.click(screen.getByText("scan.share")); });
    expect(m.drawShareCard).toHaveBeenCalledTimes(1);
    expect(m.shareOrDownload).toHaveBeenCalledWith(expect.any(Blob), "tulipday-tulip.jpg", "flower.tulip", { allowDownload: true });
  });

  it("geeft in de app een melding als delen niet kan, op het web na downloaden", async () => {
    m.native = true;
    m.shareOrDownload.mockResolvedValue("unsupported");
    const first = await scanWith(tulip);
    await act(async () => { fireEvent.click(screen.getByText("scan.share")); });
    expect(m.shareOrDownload).toHaveBeenLastCalledWith(expect.any(Blob), expect.any(String), expect.any(String), { allowDownload: false });
    expect(m.toast.info).toHaveBeenCalledWith("scan.share_unavailable");
    first.unmount();
    m.native = false;
    m.shareOrDownload.mockResolvedValue("downloaded");
    await scanWith(tulip);
    await act(async () => { fireEvent.click(screen.getByText("scan.share")); });
    expect(m.toast.success).toHaveBeenCalledWith("scan.share_downloaded");
  });

  it("slaat op maar toont geen teller of mijlpaal als de verzameling niet te laden is", async () => {
    m.fetchFinds.mockResolvedValue(null);
    await scanWith(tulip);
    expect(m.recordFind).toHaveBeenCalled();
    expect(screen.queryByText(/scan\.collection_/)).toBeNull();
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("meldt een opgeslagen vondst, ook als de sheet al dicht is", async () => {
    let finishRecord: (ok: boolean) => void = () => {};
    m.recordFind.mockReturnValue(new Promise<boolean>((r) => { finishRecord = r; }));
    const onCollected = vi.fn();
    const view = await scanWith(tulip, onCollected);
    view.rerender(<FlowerScanSheet open={false} onClose={() => {}} onCollected={onCollected} />);
    await act(async () => { finishRecord(true); });
    expect(onCollected).toHaveBeenCalled();
    expect(m.saveFindPhoto).toHaveBeenCalledWith("tulip", expect.any(File));
    expect(m.toast.success).not.toHaveBeenCalled();
  });
});
