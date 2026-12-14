# TulipDay — Release Checklist

## Elke release: build & sync

```bash
npm run release:ios      # Next build → cap sync → opent Xcode
npm run release:android  # Next build → cap sync → opent Android Studio
```

---

## iOS — App Store (eerste keer)

### 1. Apple Developer account
- Ga naar [developer.apple.com](https://developer.apple.com) → inloggen met Apple ID
- Koop membership ($99/jaar) als je die nog niet hebt
- Maak een **App ID** aan: `nl.tulipday.app`

### 2. Xcode signing
1. Open `ios/App/App.xcodeproj` in Xcode (Capacitor 8 gebruikt Swift Package Manager, er is geen `.xcworkspace`)
2. Klik op **App** in de Project Navigator
3. Tab **Signing & Capabilities**
4. Vink **Automatically manage signing** aan
5. Kies je **Team** (Apple Developer account)
6. Xcode maakt automatisch een provisioning profile aan

### 3. App Store Connect
1. Ga naar [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. **My Apps → +** → New App
   - Platform: iOS
   - Name: `TulipDay`
   - Bundle ID: `nl.tulipday.app`
   - SKU: `tulipday-nl-001`
   - Primary language: Dutch

### 4. App informatie invullen (zie teksten onderaan)

### 5. Archiveer & upload vanuit Xcode
1. Kies schema: **App (Any iOS Device)**
2. Menu: **Product → Archive**
3. In het Organizer venster: **Distribute App → App Store Connect → Upload**
4. Wacht ~10 minuten, dan verschijnt de build in App Store Connect

### 6. Testflight (optioneel, aangeraden)
- Voeg jezelf toe als internal tester in App Store Connect
- Testflight build duurt ~30 min om te verwerken
- Test op echte iPhone

### 7. Submit voor review
- Vul alle vereiste velden in (screenshots, beschrijving, privacy URL)
- Submit → duurt typisch 24-48 uur

---

## Android — Google Play (eerste keer)

### 1. Google Play Developer account
- Ga naar [play.google.com/console](https://play.google.com/console)
- Eenmalige registratiefee: $25

### 2. App aanmaken in Play Console
- **Create app** → App name: `TulipDay`
- Default language: Dutch
- App category: Travel & Local

### 3. Uploadsleutel en ondertekende AAB
1. Maak de uploadsleutel (eenmalig), **buiten de projectmap**; `keytool` vraagt zelf om een wachtwoord en je naam:
   ```bash
   mkdir -p ~/Documents/sleutels && "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool" -genkeypair -v -keystore ~/Documents/sleutels/tulipday-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   - Zet het wachtwoord in je wachtwoordmanager en bewaar een back-up van het `.jks`-bestand (bijv. ook in je wachtwoordmanager)
   - **Niet** `tulipday-OUD-openbaar.keystore` gebruiken: die stond in de openbare repo en is daarmee niet meer geheim
2. Maak `android/key.properties` (staat in `.gitignore`, zet hem nooit in git):
   ```
   storeFile=/Users/<jij>/Documents/sleutels/tulipday-upload.jks
   storePassword=<wachtwoord>
   keyAlias=upload
   keyPassword=<wachtwoord>
   ```
3. Bouw: `npm run build:mobile`, dan in `android/`: `./gradlew bundleRelease`
   → `android/app/build/outputs/bundle/release/app-release.aab`. Zonder `key.properties` is die AAB niet ondertekend.

> Sleutelbestanden (`*.keystore`, `*.jks`, `key.properties`) staan in `.gitignore`. Zet ze nooit in git.

### 4. Upload naar Play Console
- Laat **Play App Signing** aan (standaard bij nieuwe apps): Google bewaart de echte ondertekensleutel, jouw sleutel is alleen om te uploaden. Raak je die kwijt of lekt hij, dan kan Google hem vervangen
- Nieuw ontwikkelaarsaccount (persoonlijk): eerst een **gesloten test** met minimaal 12 testers, 14 dagen lang, voordat je naar productie mag
- **Production → Releases → Create new release**
- Upload de `.aab` file
- Vul release notes in

### 5. Store listing invullen (zie teksten onderaan)

### 6. Content rating, pricing, distribution
- Beantwoord de content rating vragen (geen geweld, geen 18+ → PEGI 3)
- Pricing: Gratis
- Distribution: Alle landen (of selecteer specifiek Nederland, België, Duitsland)

---

## Store listing teksten

Bijgewerkt op 6 december 2026 (bollenvelden → bloemenvelden). Geen emoji, geen merknamen van anderen (dus geen Keukenhof of Tinder:
richtlijn 2.3.7) en geen woord over de seizoenspas of de website-betaling (richtlijn 3.1.1).
Limieten tussen haakjes; de huidige lengte staat erachter.

### App Store Connect: algemeen
| Veld | Waarde |
|---|---|
| Naam (30) | `TulipDay` |
| Bundle ID | `nl.tulipday.app` |
| SKU | `tulipday-nl-001` |
| Primaire taal | Nederlands |
| Extra taal | Engels (VK). Controleer in App Store Connect of die in de Nederlandse winkel meetelt voor zoekwoorden; anders Engels (VS) |
| Categorie | Reizen (primair), Navigatie (secundair) |
| Prijs | Gratis, geen in-app aankopen |
| Apparaten | Alleen iPhone |
| Privacybeleid-URL | `https://tulipday.online/privacy` |
| Support-URL | `https://tulipday.online/support` |
| Marketing-URL | `https://tulipday.online` |
| Copyright | `2026 TulipDay` |

### Nederlands

**Ondertitel (30)** — 29
```
Bloemenvelden, bloei & routes
```

**Promotietekst (170)** — los aan te passen zonder nieuwe review
```
Krokussen vanaf februari, hyacinten en tulpen in april en mei. Plan nu al je dag in de Bollenstreek en zie straks live welke velden in bloei staan.
```

**Trefwoorden (100)** — woorden uit naam en ondertitel tellen al mee, dus niet herhaald
```
tulpen,tulpenvelden,bollenstreek,lisse,hillegom,noordwijk,sassenheim,fietsroute,wandelroute,bloemen
```

**Beschrijving (4000)**
```
TulipDay is je gids voor de Bollenstreek. Zie welke bloemenvelden nu bloeien, plan in een paar tikken je dag en laat je met gesproken aanwijzingen langs de mooiste velden leiden.

ZIEN WAT ER NU BLOEIT
Bezoekers en kwekers geven de bloei door: net begonnen, in bloei, op z'n mooist of uitgebloeid. Zo weet je voor vertrek waar het de moeite waard is.

VELDEN ONTDEKKEN
Veeg door foto's van bloemenvelden en bewaar de plekken die je wilt zien. Op de kaart vind je velden, fotoplekken, horeca en parkeerplaatsen rond Lisse, Hillegom, Sassenheim, Noordwijk, Noordwijkerhout, Voorhout en De Zilk.

JE DAG IN VIJF VRAGEN
Met wie ga je, hoeveel tijd heb je, loop, fiets of rijd je, waar heb je zin in en in welk tempo? De planner maakt er een route van die in je tijd past.

ROUTES EN NAVIGATIE
Wandel- en fietsroutes langs de velden, met navigatie in de app: gesproken afslagen, een nieuwe route als je een afslag mist en een seintje als je een bloemenveld nadert.

FIETSWEER EN MEER
Zie hoe het fietsweer vandaag en de komende dagen is, vind een fietsverhuur en volg de Bloemencorso.

DEEL WAT JE ZIET
Upload je eigen foto's van een veld en meld de bloei, zodat anderen weten wat ze kunnen verwachten.

MET RESPECT VOOR DE VELDEN
Bloemenvelden zijn het werk van kwekers. TulipDay geeft tips om ze te bekijken zonder schade: blijf op de paden en pluk geen bloemen.

In zes talen: Nederlands, Engels, Duits, Frans, Spaans en Chinees. Je hebt geen account nodig.
```

### English (U.K.)

**Subtitle (30)** — 29
```
Flower fields, bloom & routes
```

**Promotional text (170)**
```
Crocuses from February, hyacinths and tulips in April and May. Plan your day in the Dutch bulb region now and see live which fields are in bloom.
```

**Keywords (100)**
```
tulips,flowers,netherlands,holland,lisse,bulb region,cycling,bike route,walking,day trip,spring
```

**Description (4000)**
```
TulipDay is your guide to the Dutch bulb region (Bollenstreek). See which flower fields are blooming right now, plan your day in a few taps and let spoken directions lead you past the most beautiful fields.

SEE WHAT'S BLOOMING NOW
Visitors and growers report the bloom: just starting, blooming, at its peak or fading. So you know before you leave where it's worth going.

DISCOVER FIELDS
Swipe through photos of flower fields and save the places you want to see. The map shows fields, photo spots, places to eat and parking around Lisse, Hillegom, Sassenheim, Noordwijk, Noordwijkerhout, Voorhout and De Zilk.

YOUR DAY IN FIVE QUESTIONS
Who are you going with, how much time do you have, will you walk, cycle or drive, what are you in the mood for and at what pace? The planner turns it into a route that fits your time.

ROUTES AND NAVIGATION
Walking and cycling routes past the fields, with in-app navigation: spoken turns, a new route when you miss a turn and a heads-up when you approach a flower field.

CYCLING WEATHER AND MORE
Check the cycling weather for today and the coming days, find a bike rental and follow the Flower Parade (Bloemencorso).

SHARE WHAT YOU SEE
Upload your own photos of a field and report the bloom, so others know what to expect.

RESPECT THE FIELDS
Flower fields are the work of growers. TulipDay gives tips for enjoying them without damage: stay on the paths and don't pick the flowers.

Available in six languages: Dutch, English, German, French, Spanish and Chinese. No account needed.
```

### Google Play: store listing
| Veld | Waarde |
|---|---|
| App-naam (30) | `TulipDay` |
| Package | `nl.tulipday.app` |
| Standaardtaal | Nederlands (nl-NL), vertaling Engels (en-GB) |
| App of game | App |
| Categorie | Reizen en lokaal |
| Gratis of betaald | Gratis (dit is later niet meer te veranderen) |
| Contact-e-mail | `hello@tulipday.online` |
| Website | `https://tulipday.online` |
| Privacybeleid | `https://tulipday.online/privacy` |

**Korte beschrijving (80)**: nl (72) en en (76)
```
Zie wat er bloeit, plan je dag en fiets of wandel langs de bloemenvelden
```
```
See what is blooming, plan your day and cycle or walk past the flower fields
```

**Volledige beschrijving (4000)**: nl (1437) en en (1522). Eigen tekst, zonder gesproken aanwijzingen: de
Android-app heeft geen spraak (de WebView mist `speechSynthesis`). Verder gelijk aan App Store Connect hierboven;
wijzig je daar iets, werk het dan ook hier bij.

Nederlands:
```
TulipDay is je gids voor de Bollenstreek. Zie welke bloemenvelden nu bloeien, plan in een paar tikken je dag en laat je langs de mooiste velden leiden.

ZIEN WAT ER NU BLOEIT
Bezoekers en kwekers geven de bloei door: net begonnen, in bloei, op z'n mooist of uitgebloeid. Zo weet je voor vertrek waar het de moeite waard is.

VELDEN ONTDEKKEN
Veeg door foto's van bloemenvelden en bewaar de plekken die je wilt zien. Op de kaart vind je velden, fotoplekken, horeca en parkeerplaatsen rond Lisse, Hillegom, Sassenheim, Noordwijk, Noordwijkerhout, Voorhout en De Zilk.

JE DAG IN VIJF VRAGEN
Met wie ga je, hoeveel tijd heb je, loop, fiets of rijd je, waar heb je zin in en in welk tempo? De planner maakt er een route van die in je tijd past.

ROUTES EN NAVIGATIE
Wandel- en fietsroutes langs de velden, met navigatie in de app: afslagen duidelijk in beeld, een nieuwe route als je een afslag mist en een seintje als je een bloemenveld nadert.

FIETSWEER EN MEER
Zie hoe het fietsweer vandaag en de komende dagen is, vind een fietsverhuur en volg de Bloemencorso.

DEEL WAT JE ZIET
Upload je eigen foto's van een veld en meld de bloei, zodat anderen weten wat ze kunnen verwachten.

MET RESPECT VOOR DE VELDEN
Bloemenvelden zijn het werk van kwekers. TulipDay geeft tips om ze te bekijken zonder schade: blijf op de paden en pluk geen bloemen.

In zes talen: Nederlands, Engels, Duits, Frans, Spaans en Chinees. Je hebt geen account nodig.
```

English:
```
TulipDay is your guide to the Dutch bulb region (Bollenstreek). See which flower fields are blooming right now, plan your day in a few taps and let the app lead you past the most beautiful fields.

SEE WHAT'S BLOOMING NOW
Visitors and growers report the bloom: just starting, blooming, at its peak or fading. So you know before you leave where it's worth going.

DISCOVER FIELDS
Swipe through photos of flower fields and save the places you want to see. The map shows fields, photo spots, places to eat and parking around Lisse, Hillegom, Sassenheim, Noordwijk, Noordwijkerhout, Voorhout and De Zilk.

YOUR DAY IN FIVE QUESTIONS
Who are you going with, how much time do you have, will you walk, cycle or drive, what are you in the mood for and at what pace? The planner turns it into a route that fits your time.

ROUTES AND NAVIGATION
Walking and cycling routes past the fields, with in-app navigation: clear on-screen turns, a new route when you miss a turn and a heads-up when you approach a flower field.

CYCLING WEATHER AND MORE
Check the cycling weather for today and the coming days, find a bike rental and follow the Flower Parade (Bloemencorso).

SHARE WHAT YOU SEE
Upload your own photos of a field and report the bloom, so others know what to expect.

RESPECT THE FIELDS
Flower fields are the work of growers. TulipDay gives tips for enjoying them without damage: stay on the paths and don't pick the flowers.

Available in six languages: Dutch, English, German, French, Spanish and Chinese. No account needed.
```

**Afbeeldingen**
- App-pictogram 512 × 512 PNG: `store-assets/android/icon-512.png`
- Feature graphic 1024 × 500 (verplicht): `store-assets/android/feature-graphic-nl.png` en `-en.png`
- Telefoonscreenshots: `store-assets/android/nl/` en `store-assets/android/en/`, 1080 × 2160. Google Play weigert screenshots die langer zijn dan 2 : 1, dus níet de volle 1080 × 2400 van een Pixel 8

### Google Play: App content (Beleid → App-content)
| Vraag | Antwoord |
|---|---|
| Advertenties | Nee |
| App-toegang | Alle functies zonder inloggen beschikbaar |
| Doelgroep | 13 jaar en ouder (bij jonger gelden de strengere Families-regels) |
| Overheids-, financiële of gezondheidsapp | Nee |
| Nieuwsapp | Nee |
| Content rating (IARC) | Geen geweld, seks, drugs of gokken. "Gebruikers kunnen content delen": **Ja**, foto's, vooraf gekeurd en te melden. "Locatie delen met andere gebruikers": Nee. "Digitale aankopen": Nee → verwacht PEGI 3 / IARC 3+ |

### Google Play: Data safety
Gelijk houden met het privacylabel van Apple hieronder en `app/privacy/page.tsx`.
- Gegevens versleuteld tijdens verzending: **Ja** (alles via HTTPS)
- Gebruikers kunnen verwijdering aanvragen: **Ja** (Profiel → Account → Account verwijderen, of via `hello@tulipday.online`)
- Gegevens gedeeld met derden: **Nee**. Supabase, de route- en weerdiensten werken in onze opdracht; Google telt dat niet als delen

| Gegevenstype | Verzameld | Verplicht? | Doel |
|---|---|---|---|
| Locatie → Precieze locatie | Ja, **alleen tijdelijk verwerkt** (niet opgeslagen) | Optioneel | App-functionaliteit (route, weer, velden in de buurt) |
| Persoonlijke info → E-mailadres | Ja | Optioneel (alleen bij inloggen) | Accountbeheer |
| Persoonlijke info → Gebruikers-ID's | Ja | Optioneel | Accountbeheer, app-functionaliteit |
| Foto's en video's → Foto's | Ja | Optioneel | App-functionaliteit |
| Financiële info → Aankoopgeschiedenis | Ja (seizoenspas van de website) | Optioneel | App-functionaliteit |
| App-activiteit → Interacties in de app | Ja, anoniem (sessie-ID) | Verplicht | Analyse |
| App-activiteit → Overige door gebruikers gemaakte content (bloeimeldingen) | Ja | Optioneel | App-functionaliteit |

Anders dan bij Apple telt Google locatie die alleen even naar een dienst gaat wél als verzamelen. Vink daarom
"tijdelijk verwerkt" aan.

**Toestemmingen in `AndroidManifest.xml`**: internet, locatie (grof en precies) en camera. Er is bewust geen
`READ_MEDIA_IMAGES`: een foto kiezen gaat via de fotokiezer van Android. Die toestemming staat Google alleen
toe als foto's de kern van de app zijn.

### Notities voor de reviewer (App Review Information, Engels)
Geen demo-account nodig: zet "Sign-in required" uit.
```
TulipDay works without signing in: open the app, choose a language and everything is available. Sign in with Apple and email sign-in are optional (Profile > Account) and only sync saved places between devices. To test account deletion: sign in, then Profile > Account > Delete account.

Location is requested only when a feature needs it (nearby fields, weather, navigation), "while using the app" only. To try navigation: Routes > open a route > Start route. The app is made for the Bollenstreek in the Netherlands; with a location far away, set the simulated location to Lisse, Netherlands (52.257, 4.557) for realistic directions.

Photos uploaded by users are reviewed by us before they become visible.

Bloom statuses are reported by visitors and growers from February to May. Outside the season fields show no bloom status and the home screen shows a countdown to the season.

The app contains no purchases and no links to purchases. Users who bought a season pass on our website see a few extra routes when signed in with the same account.
```
De laatste alinea is eerlijk tegenover Apple, maar kan vragen oproepen over richtlijn 3.1.3. Weglaten mag;
dan ziet de reviewer gewoon de gratis routes.

### Leeftijdsclassificatie
Alle vragen "Geen" / "Nee" → **4+**. Bij "Door gebruikers gegenereerde inhoud" eerlijk "Ja": gebruikers
uploaden foto's. Die verschijnen pas na goedkeuring in het beheerpaneel (`status = 'approved'`), wat
past bij richtlijn 1.2.

### Privacylabel (App Privacy)
Gelijk houden met `app/privacy/page.tsx` en `ios/App/App/PrivacyInfo.xcprivacy`. Tracking: **Nee**.

| Gegevenstype | Gekoppeld aan gebruiker | Doel |
|---|---|---|
| Contactgegevens → E-mailadres | Ja | App-functionaliteit (alleen bij inloggen) |
| Identificatoren → Gebruikers-ID | Ja | App-functionaliteit |
| Gebruikersinhoud → Foto's of video's | Ja | App-functionaliteit |
| Gebruikersinhoud → Overige (bloeimeldingen) | Ja | App-functionaliteit |
| Aankopen → Aankoopgeschiedenis (seizoenspas) | Ja | App-functionaliteit |
| Gebruiksgegevens → Productinteractie | Nee | Analyse |

Locatie: **niet** opgeven. De app bewaart geen locatie; de positie gaat alleen in het moment zelf naar
de routeservice en het weer, en Apple telt dat niet als verzamelen.

### Open punten vóór indienen
- **Foto's melden**: geregeld. Foto's worden vooraf gekeurd en hebben een meldknop (vlag); een gemelde foto
  verdwijnt meteen en staat in het beheerpaneel onder Foto's → Gemeld (migratie `20261205000011`).
- **Bedrijfsgegevens**: handelsnaam, adres, KvK- en btw-nummer ontbreken nog op `/privacy` en `/terms`
  (wettelijk verplicht bij verkoop online) en zijn nodig voor de handelaarsstatus (DSA) in App Store Connect.
- **Concept-privacybeleid** `docs/privacybeleid-concept.md` (v1.1) heeft nog open beslissingen
  (bedrijfsgegevens, één contactadres, Supabase-regio, bewaartermijnen).

---

## Screenshot vereisten

### iPhone 6,9" (verplicht)
Maak ze in de simulator **iPhone 17 Pro Max** (1320 × 2868), in het Nederlands en in het Engels:
1. Home met de bloei van vandaag
2. Velden ontdekken (veegkaarten)
3. Kaart met velden en een route
4. Planner-resultaat ("Jouw dag")
5. Navigatie onderweg
6. Locatie met foto's en bloeistatus

In de simulator: **File → Save Screen** of `xcrun simctl io booted screenshot scherm.png`.
De app is alleen voor iPhone, dus geen iPad-screenshots nodig.

**Klaar (5 december 2026):** `store-assets/ios/nl/` en `store-assets/ios/en/`, 6 per taal, 1320 × 2868, JPEG zonder alfakanaal (Apple weigert screenshots met transparantie). Gemaakt buiten het bloeiseizoen, dus zonder bloeistatus. Maak ze in april opnieuw voor een kleurrijkere set. Bij Engels is de locatiekaart op de kaart gebruikt i.p.v. de detailpagina, omdat beschrijvingen uit de database alleen in het Nederlands zijn. Op 6 december zijn alle screenshots met "bollenvelden"/"bulb fields" opnieuw gemaakt (iOS én Android): NL 01, 03, 05, 06 en EN 01, 03, 05 (Android ook EN 06); 06 toont nu Jacoba van Beierenweg, Voorhout · veld 1.

### Android (minimaal 2)
**Klaar (6 december 2026):** `store-assets/android/nl/` en `store-assets/android/en/`, dezelfde 6 schermen als bij
iOS, 1080 × 2160 JPEG. Gemaakt in de emulator (Pixel 8, `adb shell wm size 1080x2160`, statusbalk in demomodus op
9:41). De snelheid in de navigatie staat op 0–1 km/u, omdat de emulator geen snelheid meestuurt. Bij Engels staan op
de locatiepagina Nederlandse teksten uit de database.

---

## Leeftijdsgrens
- **iOS**: 4+
- **Android / PEGI**: 3

---

## Na de eerste release: versie ophogen

```bash
# iOS: in Xcode → Project → Version + Build ophogen
# Android: in android/app/build.gradle
#   versionCode 2      ← altijd +1 bij elke upload
#   versionName "1.1"  ← semantische versie
```
