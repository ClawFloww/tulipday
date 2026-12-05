"use client";

// Callback van de admin-inloglink. Zet de Supabase-sessie op (PKCE-code of
// #access_token, net als het partnerportaal) en geeft het access token aan de
// server, die checkt of het adres in `admins` staat en de admin-cookie zet.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { adminLoginWithToken } from "../../actions";

export default function AdminAuthCallback() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function finalize() {
      try {
        const code = new URL(window.location.href).searchParams.get("code");
        if (code) await supabase.auth.exchangeCodeForSession(code);
      } catch {
        // Valt hieronder alsnog terug op no_session
      }

      // #access_token wordt asynchroon uit de URL gelezen: tot ~3s wachten
      let token: string | null = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) { token = data.session.access_token; break; }
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      if (cancelled) return;

      if (!token) {
        router.replace("/admin?error=no_session");
        return;
      }
      const ok = await adminLoginWithToken(token).catch(() => false);
      if (cancelled) return;
      router.replace(ok ? "/admin" : "/admin?error=no_admin");
    }

    finalize();
    return () => { cancelled = true; };
  }, [router]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3">
      <Loader2 size={24} className="text-gray-300 animate-spin" />
      <p className="text-sm text-gray-400">Inloggen…</p>
    </div>
  );
}
