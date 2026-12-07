import { NextRequest, NextResponse } from "next/server";
import { corsPreflight, withCors } from "@/lib/cors";
import { parseScanResult } from "@/lib/flowerScan";
import { buildScanPrompt, SCAN_SCHEMA } from "@/lib/flowerScanPrompt";
import { createAdminClient } from "@/lib/supabase-admin";
import { bearerToken, getUserFromToken } from "@/lib/supabase-server-auth";

// Bloemenscanner: herkent een bloem op een foto met Claude Haiku 5.5.
// De foto wordt alleen doorgestuurd, nooit opgeslagen of gelogd.
// Max. 10 scans per gebruiker per 24 uur (log_flower_scan).

// Ruimer dan de AI-timeout, zodat onze eigen 504 (met CORS) altijd eerst komt.
export const maxDuration = 30;

const MAX_BASE64 = 1_500_000;
const TIMEOUT_MS = 20_000;
const LOCALES = ["nl", "en", "de", "fr", "es", "zh"];

function json(req: NextRequest, body: unknown, status = 200): NextResponse {
  return withCors(req, NextResponse.json(body, { status }));
}

export async function POST(req: NextRequest) {
  const sb = createAdminClient();
  const user = await getUserFromToken(sb, bearerToken(req));
  if (!user) return json(req, { error: "not_authenticated" }, 401);

  const body: unknown = await req.json().catch(() => null);
  const { image, locale } = (body ?? {}) as { image?: unknown; locale?: unknown };
  if (typeof image !== "string" || !image || image.length > MAX_BASE64) {
    return json(req, { error: "invalid_image" }, 400);
  }
  const lang = typeof locale === "string" && LOCALES.includes(locale) ? locale : "en";

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("[flower-scan] ANTHROPIC_API_KEY ontbreekt");
    return json(req, { error: "scan_failed" }, 502);
  }

  const { data: limit, error: limitError } = await sb.rpc("log_flower_scan", { p_user: user.id });
  if (limitError) {
    console.error("[flower-scan] log_flower_scan mislukt:", limitError.message);
    return json(req, { error: "scan_failed" }, 502);
  }
  if (limit === "too_many_scans") return json(req, { error: "too_many_scans" }, 429);

  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2026-10-21",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 4000, // denken telt mee
        output_config: { effort: "low", format: { type: "json_schema", schema: SCAN_SCHEMA } },
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text: buildScanPrompt(lang) },
          ],
        }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    console.error("[flower-scan] AI-verzoek mislukt:", name || err);
    return json(req, { error: timedOut ? "timeout" : "scan_failed" }, timedOut ? 504 : 502);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("[flower-scan] AI-fout", res.status, detail.slice(0, 500));
    return json(req, { error: "scan_failed" }, 502);
  }

  const message = (await res.json().catch(() => null)) as
    | { content?: { type: string; text?: string }[] }
    | null;
  const text = message?.content?.find((b) => b.type === "text")?.text ?? "";
  const result = parseScanResult(text);
  if (!result) {
    console.error("[flower-scan] onleesbaar AI-antwoord:", text.slice(0, 300));
    return json(req, { error: "scan_failed" }, 502);
  }

  return json(req, result);
}

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req);
}
