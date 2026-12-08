import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase-admin";
import { fetchActiveSeason, isWithinSeason } from "@/lib/season";
import { bearerToken, getUserFromToken } from "@/lib/supabase-server-auth";

// Prijs staat server-side vast; de client kiest alleen het soort pas
const PRICE_ENV = { season: "STRIPE_PRICE_SEASON_PASS", day: "STRIPE_PRICE_DAY_PASS" } as const;
const PRODUCT   = { season: "season_pass", day: "day_pass" } as const;

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || secretKey.startsWith("sk_live_VERVANG")) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  // Koppel de aankoop aan het (eventueel anonieme) Supabase-account
  const admin = createAdminClient();
  const user = await getUserFromToken(admin, bearerToken(req));
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { locale = "nl", waiver = false, pass: passInput = "season" } = await req.json().catch(() => ({}));
  if (passInput !== "season" && passInput !== "day") return NextResponse.json({ error: "Unknown pass" }, { status: 400 });
  const pass: "season" | "day" = passInput;

  const priceId = process.env[PRICE_ENV[pass]];
  const season  = await fetchActiveSeason(admin);
  if (!priceId || !season) return NextResponse.json({ error: "Pass not configured" }, { status: 503 });
  // Een dagpas heeft alleen zin in het seizoen
  if (pass === "day" && !isWithinSeason(season)) return NextResponse.json({ error: "Day pass off season" }, { status: 400 });
  const origin = req.headers.get("origin") ?? "https://tulipday.online";

  // Digitale inhoud die meteen geleverd wordt: zonder uitdrukkelijke toestemming
  // en afstand van het herroepingsrecht (art. 6:230p BW) geen verkoop.
  if (waiver !== true) return NextResponse.json({ error: "Withdrawal waiver required" }, { status: 400 });
  const nl = locale === "nl";

  const stripe = new Stripe(secretKey);
  const session = await stripe.checkout.sessions.create({
    mode:                 "payment",
    payment_method_types: ["card", "ideal"],
    line_items:           [{ price: priceId, quantity: 1 }],
    client_reference_id:  user.id,
    customer_email:       user.email || undefined,
    success_url:          `${origin}/${locale}/premium/success`,
    cancel_url:           `${origin}/${locale}/premium`,
    // Bewijs van de toestemming, terug te vinden bij de betaling in Stripe
    metadata:             {
      user_id: user.id, season: String(season.year), product: PRODUCT[pass], locale,
      withdrawal_waiver: new Date().toISOString(),
    },
    payment_intent_data:  { metadata: { withdrawal_waiver: "accepted" } },
    custom_text:          {
      submit: {
        message: nl
          ? "Je hebt ingestemd met directe levering en ziet af van je herroepingsrecht. Voorwaarden: tulipday.online/terms"
          : "You agreed to immediate delivery and waive your right of withdrawal. Terms: tulipday.online/terms",
      },
    },
    locale:               nl ? "nl" : "en",
  });

  return NextResponse.json({ url: session.url });
}
