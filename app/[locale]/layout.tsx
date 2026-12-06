import { BottomNavigation } from "@/components/BottomNavigation";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { PageTransition } from "@/components/ui/PageTransition";
import { Toaster } from "@/components/ui/Toast";

export function generateStaticParams() {
  return ["en", "nl", "de", "fr", "zh", "es"].map((locale) => ({ locale }));
}

export default function LocaleLayout({
  children,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  return (
    <MotionProvider>
      {/* PageTransition herkeyert bij elke routewisseling → fade-in animatie */}
      <PageTransition>{children}</PageTransition>
      <BottomNavigation />
      <Toaster />
    </MotionProvider>
  );
}
