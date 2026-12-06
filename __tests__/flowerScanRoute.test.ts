/**
 * Tests voor app/api/flower-scan (bloemenscanner).
 *
 * Kritiekheid: MIDDEL
 * - Zonder gebruiker of boven de daglimiet mag er geen (betaalde) AI-aanroep gebeuren.
 * - Een traag of kapot AI-antwoord moet een nette foutcode geven, geen hangende app.
 */

import { beforeEach, describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
const getUser = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: () => ({ rpc, auth: { getUser } }),
}));

import { POST, maxDuration } from "@/app/api/flower-scan/route";

const IMAGE = "aGVsbG8="; // kleine geldige base64

function request(body: unknown, token: string | null = "tok"): NextRequest {
  return new NextRequest("http://localhost/api/flower-scan", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}`, "content-type": "application/json" } : { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function anthropicReply(text: string) {
  return new Response(JSON.stringify({
    content: [{ type: "thinking", thinking: "" }, { type: "text", text }],
    stop_reason: "end_turn",
  }), { status: 200 });
}

const answer = {
  isFlower: true, bulbKey: "tulip", commonName: "Tulp",
  scientificName: "Tulipa", confidence: "high", facts: [],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
  getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1" } } });
  fetchMock = vi.fn().mockResolvedValue(anthropicReply(JSON.stringify(answer)));
  vi.stubGlobal("fetch", fetchMock);
});

describe("POST /api/flower-scan", () => {
  it("weigert zonder token", async () => {
    const res = await POST(request({ image: IMAGE, locale: "nl" }, null));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("weigert een lege afbeelding zonder AI-aanroep", async () => {
    const res = await POST(request({ image: "", locale: "nl" }));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("weigert een te grote afbeelding zonder AI-aanroep", async () => {
    const res = await POST(request({ image: "A".repeat(1_600_000), locale: "nl" }));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("geeft 429 boven de daglimiet zonder AI-aanroep", async () => {
    rpc.mockResolvedValue({ data: "too_many_scans", error: null });
    const res = await POST(request({ image: IMAGE, locale: "nl" }));
    expect(res.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("telt de scan voor de juiste gebruiker", async () => {
    await POST(request({ image: IMAGE, locale: "nl" }));
    expect(rpc).toHaveBeenCalledWith("log_flower_scan", { p_user: "u1" });
  });

  it("geeft een gecontroleerd resultaat terug", async () => {
    const res = await POST(request({ image: IMAGE, locale: "nl" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(answer);
  });

  it("vraagt Claude Haiku 5.5 met een JPEG-afbeelding", async () => {
    await POST(request({ image: IMAGE, locale: "de" }));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("claude-haiku-5-5");
    const image = body.messages[0].content.find((b: { type: string }) => b.type === "image");
    expect(image.source).toEqual({ type: "base64", media_type: "image/jpeg", data: IMAGE });
  });

  it("telt geen scan als de API-sleutel ontbreekt", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const res = await POST(request({ image: IMAGE, locale: "nl" }));
    expect(res.status).toBe(502);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("geeft het model genoeg ruimte voor denken plus antwoord", async () => {
    await POST(request({ image: IMAGE, locale: "nl" }));
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.max_tokens).toBeGreaterThanOrEqual(4000);
  });

  it("laat de functie langer draaien dan de AI-timeout", () => {
    expect(maxDuration).toBeGreaterThanOrEqual(30);
  });

  it("geeft 502 bij een onbruikbaar AI-antwoord", async () => {
    fetchMock.mockResolvedValue(anthropicReply("Sorry, geen idee"));
    const res = await POST(request({ image: IMAGE, locale: "nl" }));
    expect(res.status).toBe(502);
  });

  it("geeft 504 als de AI te lang duurt", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("timeout"), { name: "TimeoutError" }));
    const res = await POST(request({ image: IMAGE, locale: "nl" }));
    expect(res.status).toBe(504);
  });
});

describe("OPTIONS /api/flower-scan", () => {
  it("staat de Authorization-header toe vanuit de app", async () => {
    const { OPTIONS } = await import("@/app/api/flower-scan/route");
    const res = OPTIONS(new NextRequest("http://localhost/api/flower-scan", {
      method: "OPTIONS",
      headers: { origin: "capacitor://localhost" },
    }));
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("capacitor://localhost");
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain("Authorization");
  });
});
