// Minimale layout voor het Partner Portal. Bewust geen swipe-UI of bottom
// navigation: dit is een operationele tool die op één tab op een telefoon
// gebruikt wordt door ondernemers die snel iets willen bijwerken. Dark mode
// en taal volgen de rest van de app.

import { Toaster } from "@/components/ui/Toast";

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen font-sans bg-surface text-ink">
      {children}
      <Toaster />
    </div>
  );
}
