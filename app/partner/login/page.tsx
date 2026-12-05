// Wrapper rond de client-only login-form. useSearchParams() in LoginClient
// vereist een Suspense-boundary tijdens prerendering, anders bail-out
// Next.js bij de static-export build.

import { Suspense } from "react";
import { PartnerSkeleton } from "@/components/partner/PartnerSkeleton";
import LoginClient from "./LoginClient";

export default function PartnerLoginPage() {
  return (
    <Suspense fallback={<PartnerSkeleton />}>
      <LoginClient />
    </Suspense>
  );
}
