"use client";

// Magic-link login voor het Partner Portal. We sturen een OTP-link naar het
// opgegeven adres en laten Supabase de redirect afhandelen via
// /partner/auth/callback. Geen wachtwoord-flow — partners zijn niet-tech-
// savvy en moeten in 2 taps kunnen inloggen.

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { useT } from "@/lib/i18n-context";
import { supabase } from "@/lib/supabase";
import { success, warning } from "@/lib/haptics";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PartnerHeader } from "@/components/partner/PartnerHeader";

const CONTACT_EMAIL = "hello@tulipday.online";

type Status = "idle" | "sending" | "sent";

const CALLBACK_ERRORS: Record<string, string> = {
  no_partner_account: "partner_portal.error_no_account",
  no_session:         "partner_portal.error_no_session",
};

export default function LoginClient() {
  const { t } = useT();
  const searchParams = useSearchParams();
  const callbackError = CALLBACK_ERRORS[searchParams.get("error") ?? ""];

  const [email,  setEmail]  = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [sendFailed, setSendFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSendFailed(false);
    setStatus("sending");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/partner/auth/callback` },
    });
    if (error) {
      warning();
      setSendFailed(true);
      setStatus("idle");
      return;
    }
    success();
    setStatus("sent");
  }

  // Een fout van de callback blijft staan tot er opnieuw verstuurd is
  const error = sendFailed
    ? t("partner_portal.error_send")
    : status === "idle" && callbackError
      ? t(callbackError, { email: CONTACT_EMAIL })
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      <PartnerHeader showLogout={false} />
      <main className="flex-1 flex items-start justify-center px-4 pt-10 pb-safe">
        <Card padding="lg" className="w-full max-w-sm">
          {status === "sent" ? (
            <div className="text-center py-2">
              <div className="relative w-12 h-12 mx-auto mb-3 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-success opacity-[0.15]" aria-hidden />
                <Mail size={22} className="relative text-success" aria-hidden />
              </div>
              <h1 className="text-headline text-ink mb-1">{t("partner_portal.check_inbox")}</h1>
              <p className="text-label font-normal text-ink-2 break-words">
                {t("partner_portal.link_sent", { email })}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-4"
                onClick={() => { setStatus("idle"); setEmail(""); }}
              >
                {t("partner_portal.other_email")}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="text-title text-ink mb-1">{t("partner_portal.title")}</h1>
              <p className="text-body text-ink-2 mb-5">{t("partner_portal.login_intro")}</p>

              <label htmlFor="partner-email" className="block text-caption font-bold uppercase tracking-wider text-ink-3 mb-2">
                {t("partner_portal.email_label")}
              </label>
              <input
                id="partner-email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("partner_portal.email_placeholder")}
                className="w-full min-h-touch px-3 py-3 rounded-xl text-body mb-4 bg-surface-3 text-ink border border-line placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={status === "sending"}
                disabled={status === "sending" || !email}
              >
                {t("partner_portal.send_link")}
              </Button>

              {error && (
                <p role="alert" className="mt-4 text-label text-danger">{error}</p>
              )}
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
