import { Suspense } from "react";
import { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { OG_LOCALE, fetchTranslations, withTranslation } from "@/lib/contentTranslations";
import LocationDetailClient from "./LocationDetailClient";

export function generateStaticParams() {
  return [{ slug: "_" }];
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string; locale: string }> }
): Promise<Metadata> {
  const { slug, locale } = await params;
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data } = await sb
    .from("locations")
    .select("id, title, short_description, image_url, address")
    .eq("slug", slug)
    .single();

  if (!data) return { title: "TulipDay" };

  const translated = await fetchTranslations(sb, "location", [data.id], locale);
  const texts      = withTranslation("location", data, translated.get(data.id));

  const title       = `${data.title} · TulipDay`;
  const description = texts.short_description ?? `Ontdek ${data.title} in de Bollenstreek.`;
  const image       = data.image_url ?? "https://tulipday.online/og-default.jpg";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images:   [{ url: image, width: 1200, height: 630, alt: data.title }],
      locale:   OG_LOCALE[locale] ?? "nl_NL",
      type:     "website",
      siteName: "TulipDay",
    },
    twitter: {
      card:        "summary_large_image",
      title,
      description,
      images:      [image],
    },
  };
}

export default function Page() {
  // useSearchParams vereist een Suspense-grens bij statische export
  return (
    <Suspense>
      <LocationDetailClient />
    </Suspense>
  );
}
