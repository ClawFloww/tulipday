"use client";

// Callback voor de magic-link-redirect. @supabase/supabase-js detecteert de
// tokens in de URL en zet de sessie zelf op. Wij checken vervolgens of de
// ingelogde user een koppeling met een actieve partner heeft. Zo niet: terug
// naar de login-pagina met een foutmelding.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n-context";
import { supabase } from "@/lib/supabase";
import { getPartnerSession } from "@/lib/partner/auth";
import { PartnerSkeleton } from "@/components/partner/PartnerSkeleton";

export default function PartnerAuthCallback() {
  const router = useRouter();
  const { t } = useT();

  useEffect(() => {
    let cancelled = false;

    async function finalize() {
      // PKCE-flow: Supabase stuurt ?code=... in de query. We wisselen die
      // expliciet voor een sessie i.p.v. te wachten tot detectSessionInUrl
      // het impliciet doet (was niet betrouwbaar genoeg).
      try {
        const url  = new URL(window.location.href);
        const code = url.searchParams.get("code");
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
        }
      } catch {
        // exchange-fout zelf negeren — onderstaande getSession-check
        // valt anders alsnog terug op no_session.
      }

      // Hash-based links (uitnodigingen vanuit admin komen via de Supabase
      // verify-endpoint terug met #access_token=...) worden door supabase-js
      // asynchroon uit de URL gelezen. Eén korte tick is daarvoor te krap:
      // op een trage verbinding zou een geldige uitnodiging dan als
      // "verlopen" eindigen. Daarom pollen we tot ~3s.
      let session = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) { session = data.session; break; }
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      if (cancelled) return;

      if (!session?.user) {
        router.replace("/partner/login?error=no_session");
        return;
      }

      // Koppeling met een actieve partner (RLS: alleen de eigen rij)
      const partner = await getPartnerSession();
      if (cancelled) return;

      if (!partner) {
        await supabase.auth.signOut();
        router.replace("/partner/login?error=no_partner_account");
        return;
      }

      router.replace("/partner/dashboard");
    }

    finalize();
    return () => { cancelled = true; };
  }, [router]);

  return <PartnerSkeleton label={t("partner_portal.signing_in")} />;
}
