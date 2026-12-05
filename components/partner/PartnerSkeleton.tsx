// Laadstaat voor de partnerpagina's (redirects, callback, dashboard): de
// vorm van het dashboard, zodat er niets verspringt.

export function PartnerSkeleton({ label }: { label?: string }) {
  return (
    <main className="px-4 pt-safe pb-safe max-w-md mx-auto" aria-busy="true">
      {label && <p className="sr-only" role="status">{label}</p>}
      <div className="skeleton-shimmer h-[57px] -mx-4 mb-6" aria-hidden />
      <div className="skeleton-shimmer h-7 w-2/3 rounded-md mb-2" aria-hidden />
      <div className="skeleton-shimmer h-4 w-1/2 rounded-md mb-6" aria-hidden />
      <div className="skeleton-shimmer h-32 rounded-2xl mb-5" aria-hidden />
      <div className="skeleton-shimmer h-[54px] rounded-2xl" aria-hidden />
    </main>
  );
}
