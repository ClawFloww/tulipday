import { BackButton } from "./BackButton";

export const metadata = {
  title: "Privacy Policy — TulipDay",
  description: "Privacy policy for the TulipDay app.",
};

// Losse, statische pagina buiten de locale-layout (ook de link vanuit de app
// en in App Store Connect); daarom tweetalig (EN + NL), wel met de design-tokens.
// Bij elke wijziging in welke gegevens de app verstuurt: hier én de
// samenvatting settings.privacy_* in messages/*.json bijwerken.

const UPDATED_EN = "13 December 2026";
const UPDATED_NL = "13 december 2026";
const CONTACT = "hello@tulipday.online";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="text-headline text-ink mb-2.5">
        {title}
      </h2>
      <div className="text-body text-ink-2 leading-relaxed">{children}</div>
    </section>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="mb-2.5">{children}</p>;
}

function Ul({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc pl-5 mb-2.5">{children}</ul>;
}

function Li({ children }: { children: React.ReactNode }) {
  return (
    <li className="mb-1.5 pl-1">
      {children}
    </li>
  );
}

function Mail() {
  return <a href={`mailto:${CONTACT}`} className="text-primary font-semibold underline-offset-2 hover:underline">{CONTACT}</a>;
}

export default function PrivacyPage() {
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
          Privacy Policy · Privacybeleid
        </p>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-[680px] px-6 py-10">

        <p className="text-label font-normal text-ink-3 mb-8">
          Last updated: {UPDATED_EN}
        </p>

        <Section title="1. Who we are">
          <P>
            TulipDay is an app and website that helps you discover tulip fields, bloom
            statuses and routes in the Dutch bulb region (Bollenstreek). Questions about
            privacy: <Mail />.
          </P>
        </Section>

        <Section title="2. Accounts">
          <P>
            You can use TulipDay without giving your name or email address. To keep your
            saved places, the app creates an <strong>anonymous account</strong> (a random
            user ID). On the website this happens only when you save something or upload a
            photo.
          </P>
          <P>
            Signing in with your <strong>email address</strong> (a one-time code) or with
            <strong> Sign in with Apple</strong> is optional. It lets you use the same
            saved places and season pass on several devices. With Sign in with Apple you
            can choose to hide your email address.
          </P>
        </Section>

        <Section title="3. What we store on our servers">
          <Ul>
            <Li>Your user ID and, if you sign in, your email address</Li>
            <Li>Places and routes you save</Li>
            <Li>Flowers you find with the flower scanner (&ldquo;My flowers&rdquo;): the species, the
                date and, if you were near a flower field, which field. Not the photo: that stays
                on your device</Li>
            <Li>Photos you upload (location data in the photo is removed before upload) and
                the location they belong to. Uploaded photos can be shown publicly in the app</Li>
            <Li>Bloom reports you send for a field</Li>
            <Li>Your season pass, if you bought one</Li>
            <Li>On the website: your push subscription, if you turned on notifications</Li>
            <Li>Anonymous usage statistics, such as which pages and locations are opened and
                whether navigation was started. These are linked to a random session ID, not
                to your name or email address</Li>
            <Li>Counts for our partners (businesses listed in the app): how often their place
                was shown, how often Website or Navigate was tapped, and how often a route to
                it was started. These counts contain no user ID, session ID or IP address and
                are stored to the hour; partners only see totals per day</Li>
          </Ul>
          <P>
            Settings such as language, theme and onboarding choices are stored only on your
            device.
          </P>
        </Section>

        <Section title="4. Location">
          <P>
            The app asks for your location only while you use it (never in the background).
            It is used to show nearby fields, weather, and to navigate. We do{" "}
            <strong>not</strong> store your location history.
          </P>
          <P>
            To calculate a route, your position and destination are sent to the routing
            service of OpenStreetMap (routing.openstreetmap.de, run by FOSSGIS e.V.). For
            weather, coordinates are sent to Open-Meteo. These requests do not include your
            account. You can refuse location access and still use most of the app.
          </P>
        </Section>

        <Section title="5. Services we use">
          <Ul>
            <Li><strong>Supabase</strong> — database, accounts and photo storage</Li>
            <Li><strong>Vercel</strong> — hosting of the website and its server functions</Li>
            <Li><strong>OpenFreeMap</strong> and <strong>MapTiler</strong> — map tiles</Li>
            <Li><strong>OpenStreetMap routing (FOSSGIS)</strong> — route calculation</Li>
            <Li><strong>Open-Meteo</strong> — weather forecasts</Li>
            <Li><strong>Google</strong> (Google Maps) — ratings and reviews of attractions,
                restaurants and cafés. Our server fetches them by place, without data about you;
                in the app, reviewers&apos; profile photos load directly from Google</Li>
            <Li><strong>Unsplash</strong> — extra photos on location pages. Our server searches
                by place, without data about you; the photos load directly from Unsplash</Li>
            <Li><strong>Anthropic</strong> (United States) — recognising flowers with the flower
                scanner. The photo is only sent for recognition and is not stored by us. To limit
                use to 10 scans a day we keep the time of each scan, without the photo, for 2 days</Li>
            <Li><strong>Stripe</strong> — payments for the season pass on the website. We never
                receive your card details</Li>
            <Li><strong>Apple</strong> — Sign in with Apple, if you choose to use it</Li>
          </Ul>
          <P>
            Like any website or online service, these providers receive your IP address when
            the app loads data from them.
          </P>
        </Section>

        <Section title="6. What we do not do">
          <Ul>
            <Li>No advertising and no advertising IDs</Li>
            <Li>No tracking across other apps or websites</Li>
            <Li>No selling or sharing of your data with third parties for their own use</Li>
          </Ul>
        </Section>

        <Section title="7. Why we use your data (legal basis)">
          <P>
            We process your data to provide the app (performance of our agreement with you),
            to improve the app with anonymous statistics (legitimate interest), and to send
            notifications only after you turn them on (consent).
          </P>
        </Section>

        <Section title="8. Your rights and deleting your data">
          <P>
            If you are signed in, you can delete your account and all data linked to it at
            any time in the app: Account → Delete account. Photos and bloom reports you shared stay visible, but
            are no longer linked to you; email us if you want them removed too. You can also ask us to see, correct, export or delete your data by emailing{" "}
            <Mail />. You have the right to file a complaint with the Dutch Data Protection
            Authority (Autoriteit Persoonsgegevens).
          </P>
        </Section>

        <Section title="9. Children">
          <P>
            TulipDay is suitable for all ages and does not knowingly collect personal data
            from children under 13 beyond what is needed for the app to work.
          </P>
        </Section>

        <Section title="10. Changes">
          <P>
            If this policy changes, we update the date at the top of this page.
          </P>
        </Section>

        <hr className="my-8 border-0 border-t border-line" />

        <h2 className="text-title text-ink mb-2">
          Nederlands
        </h2>
        <p className="text-label font-normal text-ink-3 mb-8">
          Laatst bijgewerkt: {UPDATED_NL}
        </p>

        <Section title="1. Wie zijn wij">
          <P>
            TulipDay is een app en website om bloemenvelden, de bloeistatus en routes in de
            Bollenstreek te ontdekken. Vragen over privacy: <Mail />.
          </P>
        </Section>

        <Section title="2. Accounts">
          <P>
            Je kunt TulipDay gebruiken zonder je naam of e-mailadres op te geven. Om je
            opgeslagen plekken te bewaren, maakt de app een <strong>anoniem account</strong>{" "}
            aan (een willekeurig gebruikers-ID). Op de website gebeurt dat pas als je iets
            opslaat of een foto uploadt.
          </P>
          <P>
            Inloggen met je <strong>e-mailadres</strong> (eenmalige code) of met{" "}
            <strong>Sign in with Apple</strong> is optioneel. Dan heb je je opgeslagen
            plekken en seizoenspas op meerdere apparaten. Met Sign in with Apple kun je je
            e-mailadres verbergen.
          </P>
        </Section>

        <Section title="3. Wat we op onze servers opslaan">
          <Ul>
            <Li>Je gebruikers-ID en, als je inlogt, je e-mailadres</Li>
            <Li>Plekken en routes die je opslaat</Li>
            <Li>Bloemen die je met de bloemenscanner vindt (&ldquo;Mijn bloemen&rdquo;): de soort,
                de datum en, als je bij een bloemenveld stond, welk veld. Niet de foto: die blijft
                op je toestel</Li>
            <Li>Foto&apos;s die je uploadt (locatiegegevens in de foto worden vóór het uploaden
                verwijderd) en de plek waar ze bij horen. Geüploade foto&apos;s kunnen openbaar in
                de app te zien zijn</Li>
            <Li>Bloeimeldingen die je voor een veld doorgeeft</Li>
            <Li>Je seizoenspas, als je die hebt gekocht</Li>
            <Li>Op de website: je pushabonnement, als je meldingen hebt aangezet</Li>
            <Li>Anonieme gebruiksstatistieken, zoals welke pagina&apos;s en plekken geopend worden
                en of de navigatie is gestart. Die hangen aan een willekeurig sessie-ID, niet
                aan je naam of e-mailadres</Li>
            <Li>Tellingen voor onze partners (bedrijven die in de app staan): hoe vaak hun plek
                in beeld kwam, hoe vaak op Website of Navigeer werd getikt en hoe vaak een route
                ernaartoe werd gestart. Die tellingen bevatten geen gebruikers-ID, sessie-ID of
                IP-adres en worden per uur opgeslagen; partners zien alleen totalen per dag</Li>
          </Ul>
          <P>
            Instellingen zoals taal, thema en keuzes uit de introductie staan alleen op je
            apparaat.
          </P>
        </Section>

        <Section title="4. Locatie">
          <P>
            De app vraagt je locatie alleen tijdens gebruik (nooit op de achtergrond). Die
            wordt gebruikt om velden in de buurt en het weer te tonen en om te navigeren. We
            bewaren <strong>geen</strong> locatiegeschiedenis.
          </P>
          <P>
            Voor het berekenen van een route gaan je positie en bestemming naar de
            routeservice van OpenStreetMap (routing.openstreetmap.de, van FOSSGIS e.V.).
            Voor het weer gaan coördinaten naar Open-Meteo. Daarbij wordt je account niet
            meegestuurd. Je kunt locatietoegang weigeren en het grootste deel van de app
            blijven gebruiken.
          </P>
        </Section>

        <Section title="5. Diensten die we gebruiken">
          <Ul>
            <Li><strong>Supabase</strong> — database, accounts en opslag van foto&apos;s</Li>
            <Li><strong>Vercel</strong> — hosting van de website en serverfuncties</Li>
            <Li><strong>OpenFreeMap</strong> en <strong>MapTiler</strong> — kaarttegels</Li>
            <Li><strong>OpenStreetMap-routering (FOSSGIS)</strong> — routes berekenen</Li>
            <Li><strong>Open-Meteo</strong> — weersverwachting</Li>
            <Li><strong>Google</strong> (Google Maps) — beoordelingen en reviews van attracties
                en horeca. Onze server haalt die per plek op, zonder gegevens over jou; in de app
                laden profielfoto&apos;s van reviewers rechtstreeks bij Google</Li>
            <Li><strong>Unsplash</strong> — extra foto&apos;s op locatiepagina&apos;s. Onze server
                zoekt per plek, zonder gegevens over jou; de foto&apos;s laden rechtstreeks bij
                Unsplash</Li>
            <Li><strong>Anthropic</strong> (Verenigde Staten) — bloemen herkennen met de
                bloemenscanner. De foto wordt alleen voor de herkenning verstuurd en niet door ons
                bewaard. Voor de limiet van 10 scans per dag bewaren we 2 dagen het tijdstip van
                elke scan, zonder foto</Li>
            <Li><strong>Stripe</strong> — betaling van de seizoenspas op de website. Je
                kaartgegevens krijgen wij nooit</Li>
            <Li><strong>Apple</strong> — Sign in with Apple, als je daarvoor kiest</Li>
          </Ul>
          <P>
            Zoals bij elke website of online dienst ontvangen deze partijen je IP-adres
            wanneer de app gegevens bij ze ophaalt.
          </P>
        </Section>

        <Section title="6. Wat we niet doen">
          <Ul>
            <Li>Geen advertenties en geen advertentie-ID&apos;s</Li>
            <Li>Je niet volgen in andere apps of op andere websites</Li>
            <Li>Je gegevens niet verkopen of aan anderen geven voor hun eigen gebruik</Li>
          </Ul>
        </Section>

        <Section title="7. Waarom we je gegevens gebruiken (grondslag)">
          <P>
            We verwerken je gegevens om de app te leveren (uitvoering van de overeenkomst),
            om de app te verbeteren met anonieme statistieken (gerechtvaardigd belang) en om
            meldingen te sturen, alleen als je die aanzet (toestemming).
          </P>
        </Section>

        <Section title="8. Je rechten en je gegevens verwijderen">
          <P>
            Ben je ingelogd, dan kun je je account en alle gegevens die eraan hangen altijd
            zelf verwijderen in de app: Account → Account verwijderen. Foto&apos;s en bloeimeldingen die je deelde,
            blijven zichtbaar, maar zijn dan niet meer aan jou gekoppeld; mail ons als je die
            ook weg wilt hebben. Je kunt ons ook vragen je gegevens in te zien, te
            verbeteren, over te dragen of te verwijderen via <Mail />. Je hebt het recht een
            klacht in te dienen bij de Autoriteit Persoonsgegevens.
          </P>
        </Section>

        <Section title="9. Kinderen">
          <P>
            TulipDay is geschikt voor alle leeftijden en verzamelt van kinderen onder de 13
            niet bewust meer persoonsgegevens dan nodig is om de app te laten werken.
          </P>
        </Section>

        <Section title="10. Wijzigingen">
          <P>
            Als dit beleid verandert, passen we de datum bovenaan deze pagina aan.
          </P>
        </Section>

        <div className="pt-4 text-center text-caption text-ink-3">
          © {year} TulipDay
        </div>
      </div>
    </div>
  );
}
