/**
 * Tests voor het delen van de deelkaart (lib/shareCard.ts).
 *
 * Kritiekheid: LAAG
 * - Waar delen met bestanden niet kan (desktop, sommige webviews) downloaden we.
 * - Annuleren in het deelmenu is geen fout.
 */

import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";

import { shareOrDownload } from "@/lib/shareCard";

const blob = new Blob(["jpeg"], { type: "image/jpeg" });
let click: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  click = vi.fn<() => void>();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(navigator, { share: undefined, canShare: undefined });
});

function stubShare(canShare: boolean, share: () => Promise<void>) {
  Object.assign(navigator, { canShare: vi.fn(() => canShare), share: vi.fn(share) });
}

describe("shareOrDownload", () => {
  it("deelt het bestand als het toestel dat kan", async () => {
    stubShare(true, () => Promise.resolve());
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp")).toBe("shared");
    const arg = (navigator.share as ReturnType<typeof vi.fn>).mock.calls[0][0] as ShareData;
    expect(arg.files?.[0].name).toBe("tulp.jpg");
    expect(click).not.toHaveBeenCalled();
  });

  it("downloadt als delen met bestanden niet kan", async () => {
    stubShare(false, () => Promise.resolve());
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp")).toBe("downloaded");
    expect(click).toHaveBeenCalled();
  });

  it("downloadt als er helemaal geen deelmenu is", async () => {
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp")).toBe("downloaded");
  });

  it("ziet annuleren niet als fout", async () => {
    stubShare(true, () => Promise.reject(new DOMException("weg", "AbortError")));
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp")).toBe("cancelled");
    expect(click).not.toHaveBeenCalled();
  });

  it("valt bij een andere deelfout terug op downloaden", async () => {
    stubShare(true, () => Promise.reject(new DOMException("nee", "NotAllowedError")));
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp")).toBe("downloaded");
  });

  it("downloadt niet in de app (webview) maar meldt dat delen niet kan", async () => {
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp", { allowDownload: false })).toBe("unsupported");
    stubShare(true, () => Promise.reject(new DOMException("nee", "NotAllowedError")));
    expect(await shareOrDownload(blob, "tulp.jpg", "Tulp", { allowDownload: false })).toBe("unsupported");
    expect(click).not.toHaveBeenCalled();
  });
});
