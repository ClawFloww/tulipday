import { BackButton } from "@/app/privacy/BackButton";

export const metadata = {
  title: "Support — TulipDay",
  description: "Help and contact for the TulipDay app.",
};

// Losse, statische pagina buiten de locale-layout, net als /privacy: de
// support-URL in App Store Connect en Google Play. Tweetalig (EN + NL).
// Antwoorden gelijk houden met wat de app echt doet.

const CONTACT = "hello@tulipday.online";
const BRAND = "#E8102A";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 36 }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A", marginBottom: 16 }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Q({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1A1A1A", marginBottom: 6 }}>{q}</h3>
      <div style={{ fontSize: 15, color: "#444", lineHeight: 1.7 }}>{children}</div>
    </div>
  );
}

function ContactCard({ title, body }: { title: string; body: string }) {
  return (
    <div style={{
      background: "#fff",
      border: "1px solid #E5E7EB",
      borderRadius: 16,
      padding: "20px 20px",
      marginBottom: 36,
    }}>
      <p style={{ fontSize: 17, fontWeight: 700, color: "#1A1A1A", marginBottom: 6 }}>{title}</p>
      <p style={{ fontSize: 15, color: "#444", lineHeight: 1.6, marginBottom: 14 }}>{body}</p>
      <a href={`mailto:${CONTACT}`} style={{
        display: "inline-flex",
        alignItems: "center",
        minHeight: 44,
        padding: "0 20px",
        borderRadius: 12,
        background: BRAND,
        color: "#fff",
        fontWeight: 700,
        fontSize: 15,
        textDecoration: "none",
      }}>
        {CONTACT}
      </a>
    </div>
  );
}

export default function SupportPage() {
  const year = new Date().getFullYear();

  return (
    <div style={{
      minHeight: "100vh",
      backgroundColor: "#FAFAF9",
      padding: "0 0 60px",
      fontFamily: "Inter, system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        position: "relative",
        backgroundColor: BRAND,
        padding: "calc(env(safe-area-inset-top) + 48px) 24px 32px",
        textAlign: "center",
      }}>
        <BackButton />
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", margin: 0 }}>
          TulipDay
        </h1>
        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.85)", marginTop: 4 }}>
          Support · Hulp
        </p>
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 24px" }}>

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
            <a href="/privacy" style={{ color: BRAND, fontWeight: 600 }}>privacy policy</a>, and
            the rules for using TulipDay in our{" "}
            <a href="/terms" style={{ color: BRAND, fontWeight: 600 }}>terms of use</a>.
          </Q>
        </Section>

        <hr style={{ border: "none", borderTop: "1px solid #E5E7EB", margin: "32px 0" }} />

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
            <a href="/privacy" style={{ color: BRAND, fontWeight: 600 }}>privacybeleid</a>, en de
            afspraken voor het gebruik van TulipDay in de{" "}
            <a href="/terms" style={{ color: BRAND, fontWeight: 600 }}>gebruiksvoorwaarden</a>.
          </Q>
        </Section>

        <div style={{ textAlign: "center", paddingTop: 16, color: "#767676", fontSize: 12 }}>
          © {year} TulipDay
        </div>
      </div>
    </div>
  );
}
