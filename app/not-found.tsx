import Link from "next/link";
import Image from "next/image";

// Valt buiten de taal-layout (geen vertaalcontext): daarom Nederlandse tekst.
export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-8 bg-surface">
      <Image src="/logo.png" alt="TulipDay" width={120} height={80} className="mb-6 object-contain" priority />
      <h1 className="text-title text-ink mb-2">Pagina niet gevonden</h1>
      <p className="text-body text-ink-2 mb-8">Deze pagina bestaat niet of is verplaatst.</p>
      <Link
        href="/nl/home"
        className="inline-flex min-h-[48px] items-center px-6 bg-primary text-on-primary rounded-xl text-body font-bold shadow-md
                   hover:bg-primary-dark active:scale-95 transition-transform
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        Terug naar home
      </Link>
    </div>
  );
}
