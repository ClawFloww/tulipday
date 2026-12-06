# Juridische checklist lancering TulipDay

> Opgesteld op 6 december 2026 op basis van wat de code en de bestaande teksten nu doen.
> Dit is een werklijst, geen juridisch advies. Laat de punten met **(jurist)** nalezen,
> bijvoorbeeld via het Juridisch Loket, een ondernemersjurist of de KvK-adviseurs (gratis).
>
> Prioriteit: 🔴 = moet vóór lancering · 🟠 = vóór de eerste verkoop of kort na lancering · 🟢 = aanbevolen

---

## 1. Onderneming en belasting

- [ ] 🔴 **Inschrijven bij de KvK.** Zodra je premium verkoopt ben je ondernemer. Waarschijnlijk een eenmanszaak (zie het punt over de rechtsvorm hieronder). Kies een SBI-code die past bij "uitgeven van software / apps" (bijvoorbeeld 58.29 of 62.01; de KvK helpt je kiezen). Je betaalt eenmalig een inschrijfvergoeding van ongeveer € 80.
- [ ] 🔴 **Handelsnaam "TulipDay" vastleggen** bij die inschrijving. Kijk vooraf in het Handelsregister of iemand in dezelfde branche die naam al gebruikt.
- [ ] 🔴 **Let op je adres.** Je vestigingsadres staat openbaar in het Handelsregister, op de website (§2) en in de EU ook in de App Store en Google Play (§6). Wil je je woonadres niet tonen, regel dan vóór de inschrijving een zakelijk adres (flexplek, bedrijfsverzamelgebouw). Een los postadres is niet genoeg als vestigingsadres.
- [ ] 🔴 **Btw.** Na de KvK-inschrijving krijg je van de Belastingdienst een btw-id (voor op de website en facturen) en een omzetbelastingnummer (voor aangiftes, niet publiceren).
  - Beslis of je de **kleineondernemersregeling (KOR)** aanvraagt (omzet onder € 20.000 per jaar in NL: geen btw rekenen en geen aangifte). Let op: met de KOR mag je geen btw op je facturen zetten en geen btw terugvragen.
  - Zonder KOR: digitale diensten aan Nederlandse consumenten vallen onder 21 %. Verkoop je aan consumenten in andere EU-landen voor meer dan € 10.000 per jaar, dan geldt het btw-tarief van hún land en meld je je aan voor **OSS** (éénloketsysteem). Stripe Tax kan dit uitrekenen.
  - Prijzen voor consumenten altijd **inclusief btw** tonen.
- [ ] 🔴 **Inkomstenbelasting.** Je winst geef je op in je aangifte (als winst uit onderneming of als resultaat uit overig werk). Bewaar alle kosten (Apple Developer, Google Play, Vercel, Supabase, domein, MapTiler).
- [ ] 🟠 **Administratie en bewaarplicht:** 7 jaar bewaren (facturen, Stripe-overzichten, uitbetalingen van Apple en Google). Een simpel boekhoudprogramma volstaat.
- [ ] 🟠 **Zakelijke rekening** openen en de Stripe-uitbetalingen daarheen laten gaan. Zet het Stripe-account op je onderneming met KvK-nummer.
- [ ] 🟢 **Rechtsvorm afwegen (jurist).** Bij een eenmanszaak ben je met je privévermogen aansprakelijk. Een navigatie-app met routes langs wegen en velden heeft een klein maar echt risico. Een BV kost meer (notaris, jaarstukken). Voor de start is een eenmanszaak met een goede disclaimer en een verzekering meestal genoeg.
- [ ] 🟢 **Bedrijfsaansprakelijkheidsverzekering (AVB)** overwegen, eventueel met beroepsaansprakelijkheid.

## 2. Verplichte gegevens op de website en in de app

De wet (art. 3:15d BW en de Dienstenrichtlijn) verplicht je om deze gegevens makkelijk vindbaar te tonen. Nu staat alleen `hello@tulipday.online` op de site.

- [ ] 🔴 Toon op de website (bijvoorbeeld in de footer of op een pagina "Over / Contact") én in de voorwaarden en het privacybeleid:
  - handelsnaam en je eigen naam
  - vestigingsadres
  - KvK-nummer
  - btw-id
  - e-mailadres (al aanwezig)
- [ ] 🔴 Vul die gegevens ook in in `app/privacy/page.tsx` (§1 "Wie zijn wij": daar ontbreekt de verwerkingsverantwoordelijke) en in `constants/legal.ts`. Hoog `TERMS_VERSION` / `TERMS_DATE` op.

## 3. Verkoop van de seizoenspas (Stripe, alleen website)

- [ ] 🔴 **Herroepingsrecht:** de voorwaarden zeggen dat je bij het afrekenen uitdrukkelijke toestemming vraagt en de bevestiging dat het herroepingsrecht vervalt. Controleer dat de checkout dit écht afdwingt (aanvinkvakje, niet vooraf aangevinkt) en dat je dit vastlegt (wanneer en welke tekst).
- [ ] 🔴 **Bevestiging op een duurzame drager:** na de koop een e-mail met wat er gekocht is, de prijs inclusief btw, je bedrijfsgegevens, de voorwaarden (of een link + pdf) en de bevestiging dat de koper afstand deed van het herroepingsrecht (art. 6:230s BW). Een Stripe-kwitantie kan dit deels; controleer wat erin staat.
- [ ] 🟠 **Herroepingsknop (jurist):** sinds 19 juni 2026 moeten online verkopers een herroepingsfunctie aanbieden voor contracten die via de website zijn gesloten (EU-richtlijn 2023/2673). Laat nagaan of dit geldt nu kopers afstand doen van hun herroepingsrecht, of voeg de knop gewoon toe.
- [ ] 🟠 **Factuur:** consumenten hoeven geen factuur, maar vraagt een zakelijke koper erom, dan moet die aan de btw-eisen voldoen.
- [ ] 🟠 **Abonnement of eenmalig?** Is de seizoenspas een abonnement dat automatisch verlengt, dan gelden extra regels (maandelijks opzegbaar na de eerste periode, opzegknop, melding vóór verlenging). Als eenmalige pas zonder verlenging speelt dit niet.
- [ ] 🟢 **Klachtenregeling** in de voorwaarden: hoe klaag je, binnen welke termijn reageer je. Het oude Europese ODR-platform is in juli 2025 gesloten: verwijs er niet meer naar.

## 4. Privacy (AVG)

Er ligt al een uitgebreid concept in `docs/privacybeleid-concept.md`. Open punten daaruit, plus wat er nog bij moet:

- [ ] 🔴 **Privacybeleid afmaken en live zetten** (concept → `app/privacy/page.tsx`, 6 talen): bedrijfsgegevens, datum, bewaartermijnen. Haal Resend en RevenueCat weg als die bij de lancering niet live zijn.
- [ ] 🔴 **Supabase-regio bevestigen** (EU?) in het dashboard en zo in het beleid zetten.
- [ ] 🔴 **Bewaartermijnen:** er bestaat nog geen automatische opschoning. Bouw die (bijvoorbeeld anonieme accounts zonder activiteit na X maanden weg, IP-adressen van corso-foto's na X dagen weg, analytics-events na X maanden) óf pas de tekst aan zodat die klopt met wat er gebeurt.
- [ ] 🔴 **Verwerkersovereenkomsten (DPA's)** accepteren en bewaren: Supabase, Vercel, MapTiler en straks Resend. Bij de meeste is dat een klik in het dashboard of een pdf om te ondertekenen. Stripe, Apple en Google zijn deels zelf verantwoordelijk; hun voorwaarden volstaan.
- [ ] 🔴 **Doorgifte buiten de EU** benoemen in het beleid (Vercel en andere Amerikaanse diensten: EU-US Data Privacy Framework of standaardcontractbepalingen).
- [ ] 🟠 **Verwerkingsregister** (art. 30 AVG): een simpele tabel met welke gegevens, waarom, hoelang, welke dienst. Het concept-privacybeleid is al 90 % van de inhoud.
- [ ] 🟠 **Datalekprocedure:** wat doe je als Supabase-gegevens uitlekken (binnen 72 uur melden bij de Autoriteit Persoonsgegevens) plus een datalekregister (ook voor lekken die je niet hoeft te melden).
- [ ] 🟠 **Minimumleeftijd** in de voorwaarden zetten (bijvoorbeeld 16 jaar, of jonger met toestemming van een ouder), omdat gebruikers foto's uploaden en inloggen met e-mail.
- [ ] 🟢 **DPIA:** waarschijnlijk niet verplicht (locatie wordt niet opgeslagen). Schrijf in een paar zinnen op waarom niet, zodat je dat kunt laten zien.
- [ ] 🟢 **Cookies/ePrivacy:** de site plaatst geen trackingcookies en Vercel Analytics werkt zonder cookies, dus geen cookiebanner nodig. Houd dat zo bij elke nieuwe dienst die je toevoegt.

## 5. Foto's van gebruikers (DSA en auteursrecht)

Gebruikers uploaden foto's die anderen kunnen zien. Daarmee ben je een hostingdienst onder de Digital Services Act. Als micro-onderneming (minder dan 10 mensen, minder dan € 2 mln omzet) ben je vrijgesteld van de zwaarste platformregels, maar dit geldt wel:

- [ ] 🔴 **Eén contactpunt** voor gebruikers én autoriteiten noemen (e-mailadres volstaat, in de voorwaarden).
- [ ] 🔴 **Meldmechanisme:** de vlag bij foto's bestaat al. Zorg dat melders een bevestiging krijgen en dat je beslissingen bijhoudt.
- [ ] 🟠 **Motivering bij verwijderen:** haal je een foto weg van iemand van wie je een e-mailadres hebt, stuur dan kort waarom en hoe diegene bezwaar kan maken.
- [ ] 🟠 **Voorwaarden voor uploaden:** al aanwezig (licentie aan TulipDay, geen rechten van anderen schenden). Voeg toe dat herkenbare personen niet zonder hun toestemming centraal in beeld mogen (portretrecht).

## 6. App Store en Google Play

- [ ] 🔴 **DSA-handelaarsstatus:** Apple en Google vragen of je een "trader" bent. Met premiumverkoop ben je dat. Je naam, adres, telefoonnummer en e-mail worden dan in de EU openbaar in de store (zie het adrespunt in §1). Zonder deze verklaring word je in de EU niet getoond.
- [ ] 🔴 **Apple Developer-account** op naam van je onderneming of op eigen naam (een organisatie-account vereist een D-U-N-S-nummer, gratis aan te vragen). Voor Google Play idem: een organisatie-account vraagt een D-U-N-S-nummer en een identiteitscontrole.
- [ ] 🔴 **Privacylabel (App Store)**, **Data Safety-formulier (Google Play)** en `PrivacyInfo.xcprivacy` laten kloppen met het definitieve privacybeleid.
- [ ] 🔴 **Privacybeleid-URL** en **support-URL** invullen (`tulipday.online/privacy`, `/support`).
- [ ] 🔴 **Account verwijderen:** zit in de app (Apple-eis). Google eist daarnaast een **webpagina** waar je zonder app om verwijdering kunt vragen. Controleer of die er is.
- [ ] 🔴 **Geen kooplink of prijs in de app** (staat al in `CAN_BUY_PREMIUM`). Vul bij Apple in dat de app geen in-app aankopen heeft en dat premium van een account komt ("reader"/multiplatform-uitzondering in richtlijn 3.1.3(b)). Leg dit uit in de notities voor de reviewer.
- [ ] 🟠 **Leeftijdsclassificatie** invullen (UGC-foto's → Apple vraagt naar moderatie; noem de controle vooraf en de meldvlag).
- [ ] 🟠 **Exportregels (Apple):** de app gebruikt alleen standaard HTTPS-versleuteling → "vrijgesteld" kiezen.

## 7. Licenties van data, kaarten en foto's

- [ ] 🔴 **Open-Meteo:** de gratis API is alleen voor **niet-commercieel** gebruik. Zodra TulipDay geld verdient, heb je een betaald Open-Meteo-abonnement nodig of een andere weerbron.
- [ ] 🔴 **OSRM-demoserver** (`router.project-osrm.org`) en **`routing.openstreetmap.de`:** dit zijn gratis demoservers met een gebruiksbeleid tegen zwaar of productiegebruik; ze kunnen je zonder waarschuwing blokkeren. Lees hun voorwaarden en reken op een eigen server of betaalde dienst als het druk wordt. Hetzelfde geldt voor **`brouter.de`** en **`overpass-api.de`**.
- [ ] 🔴 **MapTiler:** controleer of je abonnement commercieel gebruik toestaat (het gratis plan heeft voorwaarden en limieten) en dat de MapTiler-attributie zichtbaar is in de navigatiekaart.
- [ ] 🔴 **OpenStreetMap (ODbL):** "© OpenStreetMap contributors" zichtbaar op elke kaart en bij routedata (staat al in de projectregels; controleer ook op de navigatiekaart en in gedeelde routes). OpenFreeMap ook vermelden.
- [ ] 🔴 **Unsplash-foto's:** de Unsplash-licentie staat commercieel gebruik toe, maar hun **API-voorwaarden** eisen naamsvermelding van de fotograaf met link, het "downloaden" melden via hun download-endpoint, en geen app die op Unsplash zelf lijkt. Controleer dit in `lib/unsplash.ts` en waar de foto's getoond worden. Let op: herkenbare personen of merken op Unsplash-foto's zijn niet vrijgegeven.
- [ ] 🔴 **Alle andere foto's en teksten** bij de 185+ locaties: weet je van elke foto waar hij vandaan komt? Foto's van Google, websites van bedrijven of Wikipedia zonder juiste naamsvermelding (CC BY-SA) zijn een inbreukrisico. Vervang wat je niet kunt verantwoorden.
- [ ] 🟢 **Overzichtspagina "Bronnen en licenties"** in de app (OSM, OpenFreeMap, MapTiler, Open-Meteo, Unsplash, open-sourcebibliotheken).

## 8. Merk, namen en aansprakelijkheid

- [ ] 🟠 **Merkcheck "TulipDay"** in de registers van het BOIP (Benelux) en EUIPO. Overweeg registratie als Benelux-merk (ongeveer € 270 voor één klasse, klasse 9 en/of 39/41) zodra je zeker bent van de naam.
- [ ] 🟠 **Namen van anderen:** "Keukenhof", "Bloemencorso Bollenstreek" en logo's van bedrijven zijn merken of namen van anderen. Gebruik ze alleen beschrijvend, zonder hun logo's, en wek geen indruk van samenwerking als die er niet is. Leg afspraken met partners (corso, horeca, kwekers) schriftelijk vast, inclusief gebruik van hun foto's en logo's.
- [ ] 🔴 **Disclaimer in de app** (niet alleen in de voorwaarden):
  - bollenvelden zijn **privéterrein**: niet de velden in lopen, bloemen niet plukken, parkeerregels volgen;
  - bloeistatus is een **indicatie** van gebruikers en kan afwijken;
  - navigatie: **let op het verkeer**, verkeersborden gaan voor, en bedien de app niet tijdens het rijden of fietsen.
- [ ] 🟢 **Kwekers en eigenaren:** zorg dat een kweker kan vragen om een veld van de kaart te halen (bijvoorbeeld via `hello@tulipday.online`), en reageer daar snel op. Dat voorkomt veel gedoe.

## 9. Toegankelijkheid

- [ ] 🟢 De **European Accessibility Act** (sinds 28 juni 2025) geldt voor e-commerce, maar **micro-ondernemingen** (minder dan 10 mensen en minder dan € 2 mln omzet) die diensten leveren zijn vrijgesteld. Blijf de huidige toegankelijkheidsregels van de app volgen (contrast, aria-labels, touch targets); dat is goed voor iedereen.

---

## Volgorde (voorstel)

1. KvK-inschrijving + adreskeuze → btw-nummer + keuze KOR.
2. Bedrijfsgegevens in website, voorwaarden en privacybeleid; privacybeleid uit het concept live zetten.
3. Licenties regelen: Open-Meteo, routeservers, MapTiler, foto's.
4. Stripe-checkout en bevestigingsmail controleren; Stripe op de onderneming zetten.
5. Store-accounts: handelaarsstatus, privacylabels, verwijderpagina voor Google.
6. Disclaimers in de app; DSA-contactpunt; verwerkersovereenkomsten.
7. Laten nalezen door een jurist: voorwaarden, privacybeleid, herroeping.
