import { Suspense } from "react";

import NavigateClient from "./NavigateClient";

import { Skeleton } from "@/components/ui/Skeleton";

export default function NavigatePage() {
  return (
    <Suspense fallback={<Skeleton className="fixed inset-0 rounded-none" />}>
      <NavigateClient />
    </Suspense>
  );
}
