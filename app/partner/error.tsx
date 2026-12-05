"use client";

import { ErrorScreen } from "@/components/ui/ErrorScreen";

// Vangt fouten in het partnerportaal op (dashboard, login).
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorScreen error={error} reset={reset} homeHref="/partner/dashboard" />;
}
