import { BackButton } from "@/app/privacy/BackButton";

export const metadata = {
  title: "Support — TulipDay",
  description: "Help and contact for the TulipDay app.",
};

// Losse, statische pagina buiten de locale-layout, net als /privacy: de
// support-URL in App Store Connect en Google Play. Tweetalig (EN + NL).
// Antwoorden gelijk houden met wat de app echt doet.

const CONTACT = "hello@tulipday.online";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="text-title text-ink mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Q({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="text-headline text-ink mb-1.5">{q}</h3>
      <div className="text-body text-ink-2 leading-relaxed">{children}</div>
    </div>
  );
}

function ContactCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-5 mb-9">
      <p className="text-headline text-ink mb-1.5">{title}</p>
      <p className="text-body text-ink-2 mb-3.5">{body}</p>
      <a href={`mailto:${CONTACT}`} className="inline-flex min-h-touch items-center rounded-xl bg-primary px-5 text-body font-bold text-on-primary hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
        {CONTACT}
      </a>
    </div>
  );
}

export default function SupportPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-surface pb-16">
      {/* Header */}
      <div className="relative bg-primary px-6 pb-8 pt-[calc(env(safe-area-inset-top)+48px)] text-center text-on-primary">
        <BackButton />
        <h1 className="text-display font-display">
          TulipDay
        </h1>
        <p className="text-label font-medium opacity-90 mt-1">
          Support · Hulp
        </p>
      </div>

      <div className="mx-auto max-w-[680px] px-6 py-10">

        <ContactCard
          title="Need help?"
          body="Email us with your question. Tell us which phone you use and, if you can, add a screenshot."
        />

        <Section title="Frequently asked questions">
          <Q q="Do I need an account?">
            No. The app works right away and keeps your saved places on this device. Signing in
            with your email address or with Apple (Profile → Account) is optional and lets you use
            your saved places on other devices too.
          </Q>
          <Q q="My saved places or season pass are missing on my new phone">
            Sign in with the same email address or Apple account you used before (Profile →
            Account). Still missing? Email us from the address you signed in with.
          </Q>
          <Q q="When do the fields bloom?">
            Crocuses from February, hyacinths and tulips mostly in April and May. Bloom statuses
            are reported by visitors and growers during the season (February to May). Outside the
            season, fields show no bloom status.
          </Q>
          <Q q="How do I report the bloom of a field?">
            Start navigation on a route and tap &ldquo;Report bloom&rdquo; when you pass a field.
            This is possible from February to May.
          </Q>
          <Q q="The app can't find my location">
            On iPhone, go to Settings → TulipDay → Location and choose &ldquo;While Using the
            App&rdquo;. On Android, go to Settings → Apps → TulipDay → Permissions → Location.
            TulipDay never uses your location in the background.
          </Q>
          <Q q="Tips for navigation">
            Keep TulipDay open while you navigate; the screen stays on. Turn spoken directions on
            or off with the speaker button. Miss a turn? The app calculates a new route
            automatically.
          </Q>
          <Q q="How do I add a photo?">
            Open a location and tap &ldquo;Add photo&rdquo;. Location data is removed from the
            photo before upload, and we check every photo before it becomes visible. See a photo
            that shouldn&apos;t be there? Tap &ldquo;Report photo&rdquo; below it, or email us.
          </Q>
          <Q q="How do I delete my account?">
            Sign in, then go to Profile → Account → Delete account. Not signed in? Email us and we
            will remove your data.
          </Q>
          <Q q="Privacy and terms">
            Read what we store and why in our{" "}
            <a href="/privacy" className="text-primary font-semibold underline-offset-2 hover:underline">privacy policy</a>, and
            the rules for using TulipDay in our{" "}
            <a href="/terms" className="text-primary font-semibold underline-offset-2 hover:underline">terms of use</a>.
          </Q>
        </Section>

        <hr className="my-8 border-0 border-t border-line" />

        <ContactCard
          title="Hulp nodig?"
          body="Mail ons je vraag. Vertel welke telefoon je gebruikt en stuur als het kan een screenshot mee."
        />

        <Section title="Veelgestelde vragen">
          <Q q="Heb ik een account nodig?">
            Nee. De app werkt meteen en bewaart je opgeslagen plekken op dit toestel. Inloggen met
            je e-mailadres of met Apple (Profiel → Account) is optioneel; dan heb je je opgeslagen
            plekken ook op andere apparaten.
          </Q>
          <Q q="Mijn opgeslagen plekken of seizoenspas zijn weg op mijn nieuwe telefoon">
            Log in met hetzelfde e-mailadres of Apple-account als eerst (Profiel → Account). Nog
            steeds weg? Mail ons vanaf het adres waarmee je inlogt.
          </Q>
          <Q q="Wanneer bloeien de velden?">
            Krokussen vanaf februari, hyacinten en tulpen vooral in april en mei. Bezoekers en
            kwekers geven de bloei door tijdens het seizoen (februari tot en met mei). Buiten het
            seizoen hebben de velden geen bloeistatus.
          </Q>
          <Q q="Hoe meld ik de bloei van een veld?">
            Start de navigatie op een route en tik op &ldquo;Bloei melden&rdquo; als je langs een
            veld komt. Dat kan van februari tot en met mei.
          </Q>
          <Q q="De app vindt mijn locatie niet">
            Op een iPhone: Instellingen → TulipDay → Locatie en kies &ldquo;Bij gebruik van
            app&rdquo;. Op Android: Instellingen → Apps → TulipDay → Rechten → Locatie. TulipDay
            gebruikt je locatie nooit op de achtergrond.
          </Q>
          <Q q="Tips voor de navigatie">
            Houd TulipDay open tijdens het navigeren; het scherm blijft aan. Zet de gesproken
            aanwijzingen aan of uit met de luidsprekerknop. Afslag gemist? De app berekent vanzelf
            een nieuwe route.
          </Q>
          <Q q="Hoe voeg ik een foto toe?">
            Open een locatie en tik op &ldquo;Foto toevoegen&rdquo;. Locatiegegevens worden vóór
            het uploaden uit de foto gehaald, en we bekijken elke foto voordat hij zichtbaar wordt.
            Zie je een foto die er niet hoort? Tik eronder op &ldquo;Foto melden&rdquo; of mail ons.
          </Q>
          <Q q="Hoe verwijder ik mijn account?">
            Log in en ga naar Profiel → Account → Account verwijderen. Niet ingelogd? Mail ons, dan
            verwijderen wij je gegevens.
          </Q>
          <Q q="Privacy en voorwaarden">
            Lees wat we opslaan en waarom in ons{" "}
            <a href="/privacy" className="text-primary font-semibold underline-offset-2 hover:underline">privacybeleid</a>, en de
            afspraken voor het gebruik van TulipDay in de{" "}
            <a href="/terms" className="text-primary font-semibold underline-offset-2 hover:underline">gebruiksvoorwaarden</a>.
          </Q>
        </Section>

        <div className="pt-4 text-center text-caption text-ink-3">
          © {year} TulipDay
        </div>
      </div>
    </div>
  );
}
