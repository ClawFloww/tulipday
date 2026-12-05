"use client";

import { useParams } from "next/navigation";
import { ErrorScreen } from "@/components/ui/ErrorScreen";

// Vangt fouten in een app-pagina op; de navigatiebalk (in de layout) blijft staan.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams();
  const locale = (params?.locale as string | undefined) ?? "nl";
  return <ErrorScreen error={error} reset={reset} homeHref={`/${locale}/home`} />;
}
