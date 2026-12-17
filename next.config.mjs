import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const isMobile = process.env.BUILD_TARGET === "mobile";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export alleen voor Capacitor (iOS/Android)
  // Web (Vercel) gebruikt server rendering zodat Server Actions werken
  ...(isMobile ? { output: "export", trailingSlash: true } : {}),

  // Laat client-code weten of dit de app-build is (zie lib/links.ts)
  env: { NEXT_PUBLIC_BUILD_TARGET: isMobile ? "mobile" : "web" },

  images: {
    unoptimized: isMobile, // Capacitor heeft geen image optimizer
    // Supabase stuurt foto's met no-cache; zonder ondergrens haalt Vercel elke 60 s
    // het grote origineel opnieuw op. Niet langer dan een dag: ook corsofoto's van
    // gebruikers en profielfoto's van Google-reviewers lopen hierlangs.
    minimumCacheTTL: 60 * 60 * 24,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "maps.googleapis.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" }, // profielfoto's bij Google-reviews
    ],
  },
};

export default withNextIntl(nextConfig);
