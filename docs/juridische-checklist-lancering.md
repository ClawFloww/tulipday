# Juridische checklist lancering TulipDay

> Opgesteld op 6 december 2026 op basis van wat de code en de bestaande teksten nu doen.
> Dit is een werklijst, geen juridisch advies. Laat de punten met **(jurist)** nalezen,
> bijvoorbeeld via het Juridisch Loket, een ondernemersjurist of de KvK-adviseurs (gratis).
>
> De lijst staat op prioriteit. Binnen elke prioriteit staan de punten in de volgorde waarin je ze het best aanpakt: latere punten hebben vaak iets van eerdere nodig (KvK-nummer, adres, btw-id).
> Tussen haakjes staat het onderwerp.

---

## 🔴 Prioriteit 1 — moet vóór de lancering

### Onderneming opzetten

- [ ] **(Bedrijf) Kies je adres** vóórdat je je inschrijft. Je vestigingsadres staat openbaar in het Handelsregister, op de website en in de EU ook in de App Store en Google Play. Wil je je woonadres niet tonen, regel dan een zakelijk adres (flexplek, bedrijfsverzamelgebouw). Een los postadres is niet genoeg als vestigingsadres.
- [ ] **(Bedrijf) Handelsnaam "TulipDay" controleren** in het Handelsregister: gebruikt iemand in dezelfde branche die naam al?
- [ ] **(Bedrijf) Inschrijven bij de KvK.** Zodra je premium verkoopt ben je ondernemer. Waarschijnlijk een eenmanszaak. Kies een SBI-code voor "uitgeven van software / apps" (bijvoorbeeld 58.29 of 62.01; de KvK helpt je kiezen). Eenmalige inschrijfvergoeding van ongeveer € 80. Leg de handelsnaam TulipDay vast.
- [ ] **(Belasting) Btw regelen.** Na de KvK-inschrijving krijg je van de Belastingdienst een btw-id (voor op de website en facturen) en een omzetbelastingnummer (voor aangiftes, niet publiceren).
  - Beslis of je de **kleineondernemersregeling (KOR)** aanvraagt (omzet onder € 20.000 per jaar in NL: geen btw rekenen en geen aangifte). Met de KOR zet je geen btw op facturen en vraag je geen btw terug.
  - Zonder KOR: digitale diensten aan Nederlandse consumenten vallen onder 21 %. Verkoop je aan consumenten in andere EU-landen voor meer dan € 10.000 per jaar, dan geldt het btw-tarief van hún land en meld je je aan voor **OSS** (éénloketsysteem). Stripe Tax kan dit uitrekenen.
  - Prijzen voor consumenten altijd **inclusief btw** tonen.
- [ ] **(Belasting) Inkomstenbelasting:** je winst geef je op in je aangifte (als winst uit onderneming of als resultaat uit overig werk). Bewaar vanaf nu alle kosten (Apple Developer, Google Play, Vercel, Supabase, domein, MapTiler).

### Bedrijfsgegevens tonen

- [ ] **(Website) Verplichte gegevens** (art. 3:15d BW en de Dienstenrichtlijn) makkelijk vindbaar tonen, bijvoorbeeld in de footer of op een pagina "Over / Contact": handelsnaam en je eigen naam, vestigingsadres, KvK-nummer, btw-id en e-mailadres. Nu staat alleen `hello@tulipday.online` op de site.
- [ ] **(Website) Dezelfde gegevens in de juridische teksten:** in `app/privacy/page.tsx` (§1 "Wie zijn wij": daar ontbreekt de verwerkingsverantwoordelijke) en in `constants/legal.ts`. Hoog `TERMS_VERSION` / `TERMS_DATE` op.

### Licenties (moet geregeld zijn zodra je geld verdient)

- [ ] **(Licentie) Open-Meteo:** de gratis API is alleen voor **niet-commercieel** gebruik. Zodra TulipDay geld verdient, heb je een betaald Open-Meteo-abonnement nodig of een andere weerbron.
- [ ] **(Licentie) Routeservers:** de OSRM-demoserver (`router.project-osrm.org`), `routing.openstreetmap.de`, `brouter.de` en `overpass-api.de` zijn gratis servers met een gebruiksbeleid tegen zwaar of productiegebruik. Ze kunnen je zonder waarschuwing blokkeren. Lees hun voorwaarden en reken op een eigen server of betaalde dienst als het druk wordt.
- [ ] **(Licentie) MapTiler:** controleer of je abonnement commercieel gebruik toestaat (het gratis plan heeft voorwaarden en limieten) en dat de MapTiler-attributie zichtbaar is in de navigatiekaart.
- [ ] **(Licentie) OpenStreetMap (ODbL):** "© OpenStreetMap contributors" zichtbaar op elke kaart en bij routedata. Controleer ook de navigatiekaart en gedeelde routes. Vermeld OpenFreeMap ook.
- [ ] **(Licentie) Unsplash-foto's:** de Unsplash-licentie staat commercieel gebruik toe, maar hun **API-voorwaarden** eisen naamsvermelding van de fotograaf met link, het melden van een "download" via hun download-endpoint, en geen app die op Unsplash zelf lijkt. Controleer dit in `lib/unsplash.ts` en waar de foto's getoond worden. Herkenbare personen of merken op Unsplash-foto's zijn niet vrijgegeven.
- [ ] **(Licentie) Alle andere foto's en teksten** bij de 185+ locaties: weet je van elke foto waar hij vandaan komt? Foto's van Google, websites van bedrijven of Wikipedia zonder juiste naamsvermelding (CC BY-SA) zijn een inbreukrisico. Vervang wat je niet kunt verantwoorden.

### Privacy (AVG)

Er ligt al een uitgebreid concept in `docs/privacybeleid-concept.md`.

- [ ] **(Privacy) Supabase-regio bevestigen** (EU?) in het dashboard.
- [ ] **(Privacy) Bewaartermijnen:** er bestaat nog geen automatische opschoning. Bouw die (bijvoorbeeld anonieme accounts zonder activiteit na X maanden weg, IP-adressen van corso-foto's na X dagen weg, analytics-events na X maanden) óf pas de tekst aan zodat die klopt met wat er gebeurt.
- [ ] **(Privacy) Verwerkersovereenkomsten (DPA's)** accepteren en bewaren: Supabase, Vercel, MapTiler en straks Resend. Meestal een klik in het dashboard of een pdf om te ondertekenen. Stripe, Apple en Google zijn deels zelf verantwoordelijk; hun voorwaarden volstaan.
- [ ] **(Privacy) Privacybeleid afmaken en live zetten** (concept → `app/privacy/page.tsx`, 6 talen): bedrijfsgegevens, regio, bewaartermijnen, datum, en **doorgifte buiten de EU** (Vercel en andere Amerikaanse diensten: EU-US Data Privacy Framework of standaardcontractbepalingen). Haal Resend en RevenueCat weg als die bij de lancering niet live zijn.

### Verkoop van de seizoenspas (Stripe, alleen website)

- [ ] **(Verkoop) Stripe op je onderneming zetten** met KvK-nummer en btw-id.
- [ ] **(Verkoop) Herroepingsrecht:** de voorwaarden zeggen dat je bij het afrekenen uitdrukkelijke toestemming vraagt en de bevestiging dat het herroepingsrecht vervalt. Controleer dat de checkout dit écht afdwingt (aanvinkvakje, niet vooraf aangevinkt) en dat je vastlegt wanneer en met welke tekst iemand akkoord gaf.
- [ ] **(Verkoop) Bevestiging op een duurzame drager:** na de koop een e-mail met wat er gekocht is, de prijs inclusief btw, je bedrijfsgegevens, de voorwaarden (of een link + pdf) en de bevestiging dat de koper afstand deed van het herroepingsrecht (art. 6:230s BW). Een Stripe-kwitantie kan dit deels; controleer wat erin staat.

### Foto's van gebruikers (Digital Services Act)

Gebruikers uploaden foto's die anderen kunnen zien. Daarmee ben je een hostingdienst onder de DSA. Als micro-onderneming ben je vrijgesteld van de zwaarste platformregels, maar dit geldt wel:

- [ ] **(DSA) Eén contactpunt** voor gebruikers én autoriteiten noemen in de voorwaarden (e-mailadres volstaat).
- [ ] **(DSA) Meldmechanisme:** de vlag bij foto's bestaat al. Zorg dat melders een bevestiging krijgen en dat je je beslissingen bijhoudt.

### App Store en Google Play

- [ ] **(Stores) Developer-accounts** op naam van je onderneming of op eigen naam. Een organisatie-account vraagt bij Apple én Google een D-U-N-S-nummer (gratis aan te vragen, duurt enkele dagen) en bij Google een identiteitscontrole.
- [ ] **(Stores) DSA-handelaarsstatus:** Apple en Google vragen of je een "trader" bent. Met premiumverkoop ben je dat. Je naam, adres, telefoonnummer en e-mail worden dan in de EU openbaar in de store. Zonder deze verklaring word je in de EU niet getoond.
- [ ] **(Stores) Privacylabel (App Store)**, **Data Safety-formulier (Google Play)** en `PrivacyInfo.xcprivacy` laten kloppen met het definitieve privacybeleid.
- [ ] **(Stores) Privacybeleid-URL** en **support-URL** invullen (`tulipday.online/privacy`, `/support`).
- [ ] **(Stores) Account verwijderen:** zit in de app (Apple-eis). Google eist daarnaast een **webpagina** waar je zonder app om verwijdering kunt vragen. Controleer of die er is.
- [ ] **(Stores) Geen kooplink of prijs in de app** (staat al in `CAN_BUY_PREMIUM`). Vul bij Apple in dat de app geen in-app aankopen heeft en dat premium van een account komt (multiplatform-uitzondering, richtlijn 3.1.3(b)). Leg dit uit in de notities voor de reviewer.

### Disclaimers in de app

- [ ] **(Aansprakelijkheid) Disclaimer in de app** (niet alleen in de voorwaarden):
  - bloemenvelden zijn **privéterrein**: niet de velden in lopen, bloemen niet plukken, parkeerregels volgen;
  - bloeistatus is een **indicatie** van gebruikers en kan afwijken;
  - navigatie: **let op het verkeer**, verkeersborden gaan voor, en bedien de app niet tijdens het rijden of fietsen.

---

## 🟠 Prioriteit 2 — vóór de eerste verkoop of kort na de lancering

- [ ] **(Bedrijf) Zakelijke rekening** openen en de Stripe-uitbetalingen daarheen laten gaan.
- [ ] **(Belasting) Administratie en bewaarplicht:** 7 jaar bewaren (facturen, Stripe-overzichten, uitbetalingen van Apple en Google). Een simpel boekhoudprogramma volstaat.
- [ ] **(Verkoop) Herroepingsknop (jurist):** sinds 19 juni 2026 moeten online verkopers een herroepingsfunctie aanbieden voor contracten die via de website zijn gesloten (EU-richtlijn 2023/2673). Laat nagaan of dit geldt nu kopers afstand doen van hun herroepingsrecht, of voeg de knop gewoon toe.
- [ ] **(Verkoop) Abonnement of eenmalig?** Verlengt de seizoenspas automatisch, dan gelden extra regels (maandelijks opzegbaar na de eerste periode, opzegknop, melding vóór verlenging). Als eenmalige pas zonder verlenging speelt dit niet.
- [ ] **(Verkoop) Factuur:** consumenten hoeven geen factuur, maar vraagt een zakelijke koper erom, dan moet die aan de btw-eisen voldoen.
- [ ] **(Privacy) Minimumleeftijd** in de voorwaarden zetten (bijvoorbeeld 16 jaar, of jonger met toestemming van een ouder), omdat gebruikers foto's uploaden en inloggen met e-mail.
- [ ] **(Privacy) Verwerkingsregister** (art. 30 AVG): een simpele tabel met welke gegevens, waarom, hoelang, welke dienst. Het concept-privacybeleid is al 90 % van de inhoud.
- [ ] **(Privacy) Datalekprocedure:** wat doe je als Supabase-gegevens uitlekken (binnen 72 uur melden bij de Autoriteit Persoonsgegevens), plus een datalekregister (ook voor lekken die je niet hoeft te melden).
- [ ] **(DSA) Motivering bij verwijderen:** haal je een foto weg van iemand van wie je een e-mailadres hebt, stuur dan kort waarom en hoe diegene bezwaar kan maken.
- [ ] **(DSA) Uploadvoorwaarden aanvullen:** herkenbare personen niet zonder hun toestemming centraal in beeld (portretrecht).
- [ ] **(Stores) Leeftijdsclassificatie** invullen (foto's van gebruikers → Apple vraagt naar moderatie; noem de controle vooraf en de meldvlag).
- [ ] **(Stores) Exportregels (Apple):** de app gebruikt alleen standaard HTTPS-versleuteling → "vrijgesteld" kiezen.
- [ ] **(Merk) Namen van anderen:** "Keukenhof", "Bloemencorso Bollenstreek" en logo's van bedrijven zijn merken of namen van anderen. Gebruik ze alleen beschrijvend, zonder hun logo's, en wek geen indruk van samenwerking als die er niet is. Leg afspraken met partners (corso, horeca, kwekers) schriftelijk vast, inclusief gebruik van hun foto's en logo's.
- [ ] **(Merk) Merkcheck "TulipDay"** in de registers van het BOIP (Benelux) en EUIPO. Overweeg registratie als Benelux-merk (ongeveer € 270 voor één klasse, klasse 9 en/of 39/41) zodra je zeker bent van de naam.
- [ ] **(Jurist) Laten nalezen:** voorwaarden, privacybeleid en de herroepingsregeling.

---

## 🟢 Prioriteit 3 — aanbevolen

- [ ] **(Bedrijf) Rechtsvorm afwegen (jurist).** Bij een eenmanszaak ben je met je privévermogen aansprakelijk. Een navigatie-app met routes langs wegen en velden heeft een klein maar echt risico. Een BV kost meer (notaris, jaarstukken). Voor de start is een eenmanszaak met een goede disclaimer en een verzekering meestal genoeg.
- [ ] **(Bedrijf) Bedrijfsaansprakelijkheidsverzekering (AVB)** overwegen, eventueel met beroepsaansprakelijkheid.
- [ ] **(Verkoop) Klachtenregeling** in de voorwaarden: hoe klaag je, binnen welke termijn reageer je. Het oude Europese ODR-platform is in juli 2025 gesloten: verwijs er niet meer naar.
- [ ] **(Privacy) DPIA:** waarschijnlijk niet verplicht (locatie wordt niet opgeslagen). Schrijf in een paar zinnen op waarom niet, zodat je dat kunt laten zien.
- [ ] **(Privacy) Cookies/ePrivacy:** de site plaatst geen trackingcookies en Vercel Analytics werkt zonder cookies, dus geen cookiebanner nodig. Houd dat zo bij elke nieuwe dienst die je toevoegt.
- [ ] **(Licentie) Pagina "Bronnen en licenties"** in de app (OSM, OpenFreeMap, MapTiler, Open-Meteo, Unsplash, open-sourcebibliotheken).
- [ ] **(Aansprakelijkheid) Kwekers en eigenaren:** zorg dat een kweker kan vragen om een veld van de kaart te halen (bijvoorbeeld via `hello@tulipday.online`), en reageer daar snel op. Dat voorkomt veel gedoe.
- [ ] **(Toegankelijkheid) European Accessibility Act** (sinds 28 juni 2025): geldt voor e-commerce, maar **micro-ondernemingen** (minder dan 10 mensen en minder dan € 2 mln omzet) die diensten leveren zijn vrijgesteld. Blijf de huidige toegankelijkheidsregels van de app volgen (contrast, aria-labels, touch targets); dat is goed voor iedereen.
