/**
 * Tests voor FlowerScanSheet (bloemenscanner).
 *
 * Kritiekheid: MIDDEL
 * - Een scan die nog loopt als de sheet sluit, mag daarna geen oud resultaat tonen.
 */

import { describe, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import type { ScanOutcome } from "@/lib/flowerScan";

let resolveScan: (o: ScanOutcome) => void = () => {};

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/lib/i18n-context", () => ({ useT: () => ({ t: (key: string) => key, locale: "nl" }) }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/haptics", () => ({ success: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({ toast: { info: vi.fn() } }));
vi.mock("@/components/ui/BottomSheet", () => ({
  BottomSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}));
vi.mock("@/lib/flowerScan", () => ({
  scanFlower: () => new Promise<ScanOutcome>((r) => { resolveScan = r; }),
  fetchBloomingFields: () => Promise.resolve([]),
}));

import { FlowerScanSheet } from "@/components/scan/FlowerScanSheet";

describe("FlowerScanSheet", () => {
  it("toont geen oud resultaat na sluiten en heropenen tijdens een scan", async () => {
    globalThis.URL.createObjectURL = () => "blob:x";
    globalThis.URL.revokeObjectURL = () => {};
    const { rerender, container } = render(<FlowerScanSheet open onClose={() => {}} />);

    const input = container.querySelectorAll<HTMLInputElement>("input[type=file]")[1];
    fireEvent.change(input, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    expect(screen.getByText("scan.scanning")).toBeTruthy();

    rerender(<FlowerScanSheet open={false} onClose={() => {}} />);
    rerender(<FlowerScanSheet open onClose={() => {}} />);

    await act(async () => {
      resolveScan({
        ok: true,
        result: { isFlower: true, bulbKey: null, commonName: "Roos", scientificName: null, confidence: "high", facts: ["f"] },
      });
    });

    expect(screen.getByText("scan.intro")).toBeTruthy();
    expect(screen.queryByText("Roos")).toBeNull();
  });
});
