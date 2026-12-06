import { GEBRUIKSVOORWAARDEN, TERMS_OF_USE, TERMS_DATE, TERMS_VERSION } from "@/constants/legal";
import { BackButton } from "../privacy/BackButton";

export const metadata = {
  title: "Terms of Use — TulipDay",
  description: "Terms of use and sale for the TulipDay app and season pass.",
};

// Losse, statische pagina buiten de locale-layout, net als /privacy: kopers
// op de website moeten de voorwaarden vóór het afrekenen kunnen lezen. De
// tekst komt uit constants/legal.ts (dezelfde als in de onboarding).


function Terms({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((block) => {
        const [first, ...rest] = block.split("\n");
        return (
          <section key={first} className="mb-7">
            <h3 className="text-headline text-ink mb-2">{first}</h3>
            {rest.map((line) => (
              <p key={line} className="text-body text-ink-2 leading-relaxed mb-2">{line}</p>
            ))}
          </section>
        );
      })}
    </>
  );
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-surface pb-16">
      <div className="relative bg-primary px-6 pb-8 pt-[calc(env(safe-area-inset-top)+48px)] text-center text-on-primary">
        <BackButton />
        <h1 className="text-display font-display">
          TulipDay
        </h1>
        <p className="text-label font-medium opacity-90 mt-1">
          Terms of Use · Gebruiksvoorwaarden
        </p>
      </div>

      <div className="mx-auto max-w-[680px] px-6 py-10">
        <p className="text-label font-normal text-ink-3 mb-8">
          Versie {TERMS_VERSION} · {TERMS_DATE} ·{" "}
          <a href="#en" className="text-primary font-semibold underline-offset-2 hover:underline">English below</a> ·{" "}
          <a href="/privacy" className="text-primary font-semibold underline-offset-2 hover:underline">Privacybeleid / Privacy policy</a>
        </p>

        <h2 className="text-title text-ink mb-6">Gebruiksvoorwaarden</h2>
        <Terms text={GEBRUIKSVOORWAARDEN} />

        <hr className="my-10 border-0 border-t border-line" />

        <h2 id="en" className="text-title text-ink mb-6">Terms of Use</h2>
        <Terms text={TERMS_OF_USE} />
      </div>
    </div>
  );
}
