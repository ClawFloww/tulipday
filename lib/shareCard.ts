// Deelkaart: een staand plaatje (1080 × 1350) van een gevonden bloem.
// Wordt in de browser getekend; de foto verlaat het toestel alleen als de
// gebruiker zelf deelt. Kleuren zijn hex: canvas leest geen CSS-variabelen.

const W = 1080;
const H = 1350;
const PAD = 72;
const LOGO = 96;

const WHITE = "#FFFFFF";
const WHITE_SOFT = "rgba(255,255,255,0.85)";
const SHADE = "rgba(0,0,0,0.78)";

export type ShareCardText = {
  name: string;
  latin: string | null;
  /** Veldnaam of plaats, als bekend. */
  place: string | null;
  date: string;
  brand: string;
};

export async function drawShareCard(photo: Blob, text: ShareCardText): Promise<Blob> {
  const [img, logo] = await Promise.all([loadImage(URL.createObjectURL(photo), true), loadImage("/logo.png", false)]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("geen canvas");

  // Foto als cover
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

  // Donker verloop onder (tekst) en boven (logo)
  const bottom = ctx.createLinearGradient(0, H * 0.5, 0, H);
  bottom.addColorStop(0, "rgba(0,0,0,0)");
  bottom.addColorStop(1, SHADE);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);
  const top = ctx.createLinearGradient(0, 0, 0, 260);
  top.addColorStop(0, "rgba(0,0,0,0.45)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 260);

  const body = cssFont("--font-body", "Inter");
  const display = cssFont("--font-display", "Plus Jakarta Sans");
  ctx.fillStyle = WHITE;
  ctx.textBaseline = "alphabetic";

  // Logo + merknaam
  ctx.drawImage(logo, PAD, PAD, LOGO, LOGO);
  ctx.font = `700 46px ${display}`;
  ctx.fillText(text.brand, PAD + LOGO + 24, PAD + LOGO / 2 + 16);

  // Tekst onderaan, van onder naar boven
  let y = H - PAD;
  ctx.fillStyle = WHITE_SOFT;
  ctx.font = `500 38px ${body}`;
  ctx.fillText(fit(ctx, [text.place, text.date].filter(Boolean).join(" · "), W - PAD * 2), PAD, y);
  y -= 64;
  if (text.latin) {
    ctx.font = `italic 400 44px ${body}`;
    ctx.fillText(fit(ctx, text.latin, W - PAD * 2), PAD, y);
    y -= 72;
  }
  ctx.fillStyle = WHITE;
  let size = 96;
  ctx.font = `800 ${size}px ${display}`;
  while (size > 48 && ctx.measureText(text.name).width > W - PAD * 2) {
    size -= 4;
    ctx.font = `800 ${size}px ${display}`;
  }
  ctx.fillText(fit(ctx, text.name, W - PAD * 2), PAD, y);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("geen afbeelding"))), "image/jpeg", 0.9));
}

export type ShareOutcome = "shared" | "downloaded" | "cancelled" | "unsupported";

/**
 * Deelmenu met het plaatje; kan dat niet, dan downloaden. In de app (webview)
 * werkt downloaden niet betrouwbaar: geef dan allowDownload: false → "unsupported".
 */
export async function shareOrDownload(
  blob: Blob,
  fileName: string,
  title: string,
  { allowDownload = true }: { allowDownload?: boolean } = {},
): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // Andere fout (bijv. niet toegestaan): val terug op downloaden
    }
  }
  if (!allowDownload) return "unsupported";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
  return "downloaded";
}

// ─── Intern ─────────────────────────────────────────────────────────────────

function loadImage(src: string, revoke: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { if (revoke) URL.revokeObjectURL(src); resolve(img); };
    img.onerror = () => { if (revoke) URL.revokeObjectURL(src); reject(new Error("afbeelding niet te laden")); };
    img.src = src;
  });
}

/** Lettertype van next/font (CSS-variabele op <body>), met terugval. */
function cssFont(variable: string, fallback: string): string {
  const family = getComputedStyle(document.body).getPropertyValue(variable).trim();
  return family ? `${family}, ${fallback}, sans-serif` : `${fallback}, sans-serif`;
}

/** Kort tekst in met "…" tot hij in de breedte past. */
function fit(ctx: CanvasRenderingContext2D, value: string, max: number): string {
  if (ctx.measureText(value).width <= max) return value;
  let s = value;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}
