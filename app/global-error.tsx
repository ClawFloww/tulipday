"use client";

import "./globals.css";
import { I18nProvider } from "@/lib/i18n-context";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

// Laatste vangnet: fouten in de root-layout zelf, en in delen zonder eigen
// error.tsx (admin). Vervangt de root-layout, dus eigen <html>, CSS, vertaling
// en thema.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('tulipday_theme')||'system';var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased bg-surface">
        <I18nProvider>
          <ErrorScreen error={error} reset={reset} homeHref="/" />
        </I18nProvider>
      </body>
    </html>
  );
}
