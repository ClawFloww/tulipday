# TulipDay – Claude Code-prompts (bijgewerkt 6 december 2026)

Herschreven versie van de oorspronkelijke lijst, afgestemd op wat er al gebouwd is en op CLAUDE.md.

**Werkwijze**
- Eén prompt per sessie; daarna `/clear`.
- Elke prompt eindigt met "Maak eerst een plan en wacht op mijn akkoord". Plan mode (`Shift+Tab`) mag ook.
- Na elke sessie: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, controle op ~390 px (licht én donker), daarna `npm run cap:sync` en testen op een toestel.
- Je hoeft in de prompts niets te herhalen wat al in CLAUDE.md staat (merkkleur, tokens, i18n in 6 talen, geen nieuwe dependencies zonder overleg, privacybestanden bijwerken). Claude Code leest dat zelf.

**Weggelaten of samengevoegd ten opzichte van de oude lijst**
| Oud | Waarom |
|---|---|
| 0. Conventies | Staat al in CLAUDE.md |
| 2. Live navigatie | Al gebouwd (`app/[locale]/navigate/`, `lib/navigation/`). Alleen nog kleine aanvullingen, zie prompt F |
| 3. Micro-interacties | Haptiek, Skeleton, EmptyState en 44 px-tikdoelen bestaan al. Vervangen door een controleronde (prompt A) |
| 11. Meertaligheid | Al 6 talen via next-intl. Alleen vertaalde Supabase-inhoud ontbreekt nog (prompt J) |
| 12. Dagplanner | Bestaat al (`app/[locale]/plan/`). Koppeling met voorspelling en weer zit in prompt B en E |
| PostHog / Sentry | Niet in de code (CLAUDE.md). Events via `lib/analytics.ts` |

**Volgorde:** A → B → C → D → E → F → G → H → I → J. B (bloeivoorspelling) voedt C, E en H.

---

## A. Consistentieronde UI (vervangt oud 3)

```
Loop de hele app na op afwijkingen van het design system in CLAUDE.md, zonder nieuwe functies toe te voegen.

Zoek en rapporteer eerst (nog niets wijzigen):
- Spinners waar inhoud laadt (moet Skeleton zijn; spinner alleen ín knoppen).
- Lege lijsten of fouten zonder EmptyState of zonder actie "Opnieuw proberen".
- Losse <button> voor acties in plaats van Button/IconButton; icoonknoppen zonder aria-label.
- Tikdoelen kleiner dan 44 px, hex-kleuren in componenten (behalve MapLibre), hardcoded tekst buiten /admin.
- Animaties die prefers-reduced-motion niet respecteren (framer-motion: useReducedMotion of MotionConfig).
- Belangrijke acties zonder haptiek uit lib/haptics.ts.
- Overgangen tussen pagina's: is er een consistente aanpak? Zo niet, stel er één voor met framer-motion.

Geef een lijst per bestand met de afwijking en de voorgestelde fix, gegroepeerd per soort. Wacht op mijn akkoord voordat je iets aanpast.
```

---

## B. Bloeivoorspelling (oud 4)

```
Voeg een bloeivoorspelling per bloemenveld toe.

Bestaand, niet dubbel bouwen:
- Bloeistatus = locations.bloom_status (early → blooming → peak → ending), lib/bloomStatus.ts, BloomBadge.
- advance_bloom_status schuift de status elke nacht door (migratie 20261205000007); meldingen via report_bloom → bloom_updates.
- lib/weather.ts haalt al Open-Meteo op.

Wat er moet komen:
- Tabel bloom_forecasts (location_id, predicted_peak_start, predicted_peak_end, confidence low/medium/high, updated_at), RLS: lezen voor iedereen, schrijven alleen service role.
- Bolsoort per veld als die nog niet bestaat (controleer eerst locations en LocationTag). Nieuwe kolom = migratie + type in lib/types.ts.
- Logica als pure, geteste functie in lib/ (vitest in __tests__/): baseline-piekweek per bolsoort, correctie met graaddagen (Open-Meteo historisch + voorspelling voor de Bollenstreek), bijsturing met recente bloom_updates van hetzelfde veld en velden binnen een paar km. Betrouwbaarheid hangt af van het aantal recente meldingen.
- Dagelijks draaien met pg_cron (zoals advance_bloom_status) of een Vercel-route met schedule. Leg uit welke je kiest en waarom.
- Alleen in het bloeiseizoen tonen (isBloomSeason).

UI:
- Op de locatiepagina en in LocationSheet: "Piek verwacht over ±5 dagen" / "Nu op z'n mooist", met label voor de betrouwbaarheid; bij lage betrouwbaarheid "Verwachting onzeker".
- Kaartfilter "Deze week op z'n mooist" naast de bestaande filters.
- Planner: gebruik de voorspelling voor de gekozen datum in lib/planner/scoring.ts (bestaande acceptatiecriteria blijven gelden).

Maak eerst een plan en wacht op mijn akkoord.
```

---

## C. Drukte-indicator (oud 5)

```
Verbeter de drukte-indicator.

Bestaand: locations.crowd_score (1–5), getoond op de locatiepagina (CROWD_KEYS in LocationDetailClient.tsx) en gebruikt in lib/planner/routeOptimizer.ts. Dit is nu een vaste waarde.

Wat er moet komen:
- Een pure functie estimateCrowd in lib/ met unit tests. Factoren: crowd_score als basis, weekdag/weekend, schoolvakanties en feestdagen (NL + DE, als statische lijst in de code), tijd van de dag, bloeipiek (uit bloom_forecasts) en weer (lib/weather.ts).
- Gebruikersmeldingen: snelknop "Rustig / Druk / Erg druk" op de locatiepagina, telt 2 uur mee. Via een Supabase-functie met limiet per gebruiker, net als report_bloom.
- Resultaat in 3 niveaus met de tekst "Schatting".
- Bij "druk": "Rustiger alternatief vlakbij", een veld binnen 3 km met vergelijkbare bloei.
- Planner en routeOptimizer gebruiken estimateCrowd in plaats van alleen crowd_score.

Maak eerst een plan en wacht op mijn akkoord.
```

---

## D. Pushmeldingen in de app (oud 6)

```
Breid pushmeldingen uit naar de iOS- en Android-app.

Bestaand: web push via web-push, lib/pushClient.ts, public/sw.js en tabel push_subscriptions (migratie 20260419000002). Zoek uit hoe en waar die nu verstuurd worden en wat er in de app (Capacitor) gebeurt.

Wat er moet komen:
- Native push met @capacitor/push-notifications (FCM/APNs). Dat is een nieuwe dependency: leg eerst uit wat er nodig is (Firebase-project, APNs-sleutel, Xcode-capability) en wacht op akkoord.
- Eén opslagtabel voor web- én native tokens (uitbreiden of naast push_subscriptions; kies en leg uit), met platform en voorkeuren, RLS aan.
- Toestemming pas vragen na een duidelijk moment (bijv. na het bewaren van een veld), met uitleg vooraf.
- Soorten, elk apart aan/uit in de instellingen: veld in volle bloei (gebruikt B), ideale fietsdag (lib/weather.ts calcCyclingScore), corso-updates (alleen in de corsoperiode).
- Max. 1 melding per dag per gebruiker, niet tussen 21:00 en 08:00.
- Tik op een melding opent het juiste scherm.
- Privacy bijwerken volgens CLAUDE.md, ook PrivacyInfo.xcprivacy.

Maak eerst een plan en wacht op mijn akkoord.
```

---

## E. Wind en weer per route (oud 7)

```
Voeg weersinformatie per route toe.

Bestaand: lib/weather.ts (Open-Meteo, weatherCondition, windDirectionLabel, calcCyclingScore/calcWalkingScore) en app/[locale]/weather/page.tsx. Hergebruik dit; geen tweede weerclient.

Wat er moet komen:
- In het routeoverzicht en in de planner-resultaten: temperatuur, kans op regen en wind voor het gekozen tijdstip.
- Fietsroutes: pure functie in lib/ (met tests) die per segment van de routelijn ([lng, lat]) de windcomponent berekent: "Vooral meewind" / "Let op: tegenwind op de terugweg". Teksten als i18n-sleutels, niet uit de lib-functie.
- Waarschuwing bij regenkans > 60% of windkracht 6+.
- Cache 30 minuten per locatie en tijdvak.

Maak eerst een plan en wacht op mijn akkoord.
```

---

## F. Navigatie: aanvullingen (rest van oud 2 en 8)

```
Kleine aanvullingen op de bestaande navigatiemodus (app/[locale]/navigate/, lib/navigation/). Verander niets aan tracking, off-route of camera; die zijn afgesteld.

- Knop "Noord boven" naast "Hercentreer" (wissel tussen heading-up en north-up).
- Gereden deel van de route grijs, resterend deel merkrood, via addRouteLayers/setRouteLines (voortgang 'along' bestaat al).
- Lagere GPS-belasting bij stilstand, als dat kan zonder de NativeLocationPlugin en maximumAge: 0 aan te tasten. Onderzoek eerst of dit iets oplevert en zeg het als het niet de moeite is.
- Bij aankomst bij een bloemenveld, naast "Bloei melden": "Blijf op het pad, dan blijft het veld mooi voor iedereen."

Maak eerst een plan en wacht op mijn akkoord.
```

---

## G. Fotoplekken (rest van oud 8)

```
Voeg fotoplekken toe aan velden.

Bestaand: etiquette-uitleg in onboarding en instellingen (getLegalDocs), categorie photo_spot in de planner. Controleer eerst of photo_spot al als locatie bestaat en of een fotoplek daarmee kan.

- Per veld optioneel één of meer fotoplekken (punt langs weg of pad waar je mag staan), als eigen kaarticoon (pin-<category> in lib/mapIcons.ts).
- Beheer in het adminpanel als nieuwe sectie in het bestaande SECTIONS-patroon.
- Eenmalige, overslaanbare etiquette-tip bij het eerste gebruik van de kaart, als die er nog niet is (controleer onboarding).

Maak eerst een plan en wacht op mijn akkoord.
```

---

## H. Offline modus (oud 9) – staat al als premiumfunctie beloofd

```
"Offline mode" staat in PREMIUM_FEATURES (lib/premium.ts) en op de premiumpagina, maar bestaat nog niet. Bouw het.

- Kaarttegels: we gebruiken OpenFreeMap (en MapTiler in de navigatiekaart). Zoek de voorwaarden voor bulkdownload/offline gebruik op en vat ze samen. Stel zo nodig een eigen PMTiles-bestand voor de Bollenstreek voor (Protomaps, gehost op Supabase Storage of Vercel Blob), met grootte en kosten.
- Knop "Download voor offline gebruik" per route en voor de hele Bollenstreek, alleen voor premium.
- Routes, locaties, horeca en thumbnails in IndexedDB (zonder nieuwe library als het kan; anders eerst overleggen). public/sw.js bestaat al: kijk of die mee kan doen.
- Bloeimeldingen en foto-uploads die offline gedaan worden in een wachtrij; versturen zodra er weer verbinding is.
- Status in de UI: "Offline – laatst bijgewerkt om 14:32". Opslagruimte tonen met een knop om te verwijderen.

Maak eerst een plan en wacht op mijn akkoord.
```

---

## I. Faciliteitenlaag (oud 10)

```
Voeg een faciliteitenlaag toe aan de kaart.

Bestaand: lib/routing/overpass-api.ts en overpass-cache.ts (nu voor knooppunten, met OVERPASS_ATTRIBUTION). Parkeren zit ook als categorie in locations; voorkom dubbele parkeerpunten.

- Ophalen: openbare toiletten, laadpunten voor e-bikes (amenity=charging_station + bicycle=yes), fietsenstallingen en eventueel parkeren. Alleen het Bollenstreek-gebied.
- Niet live per gebruiker naar Overpass: wekelijks verversen naar een Supabase-tabel of statische JSON.
- Toggle-chips (Chip) boven de kaart: Parkeren · Toiletten · Laden · Fietsenstalling.
- Attributie "© OpenStreetMap-bijdragers" (ODbL) zichtbaar zodra de laag aan staat.

Maak eerst een plan en wacht op mijn akkoord.
```

---

## J. Vertaalde inhoud uit Supabase (rest van oud 11)

```
De UI is al vertaald in 6 talen (next-intl). Content uit Supabase (veldnamen, beschrijvingen, horeca-info, routes) is nog Nederlands. Controleer dat eerst.

- Vertaalkolommen of een translations-tabel (kies en leg uit), met terugval op Nederlands.
- Machinevertalingen klaarzetten voor en/de/fr/es/zh, gemarkeerd als "nog te controleren" in het adminpanel.
- Datums, getallen en afstanden overal opmaken volgens de gekozen taal (controleer waar dat nog niet gebeurt).

Maak eerst een plan en wacht op mijn akkoord.
```

---

## K. Badges (oud 13)

```
Voeg een licht badgesysteem toe om terugkeren en bloeimeldingen te stimuleren.

- Badges: Eerste bloeimelding · 5 van de 7 kerndorpen bezocht · 10 velden gezien · Corso-bezoeker · Vroege vogel (veld bezocht voor 08:00).
- "Bezocht" telt alleen als de gebruiker echt binnen 100 m was (GPS, nauwkeurigheid ≤ 50 m, zoals bij aankomst in de navigatie).
- Tabellen badges en user_badges, RLS aan; toekennen server-side.
- Op de profielpagina: verdiende en nog te halen badges; korte viering met framer-motion en haptics.success bij het verdienen.
- Geen ranglijsten met namen van anderen. Privacy bijwerken (locatiebezoeken worden opgeslagen).

Maak eerst een plan en wacht op mijn akkoord.
```

---

## L. Route delen: app-links en voorbeeldkaartje (rest van oud 14)

```
Gedeelde routes bestaan al: lib/sharedRoutes.ts, tabel shared_routes (migratie 20260423000001), pagina app/[locale]/route/custom/[shareId]. Bouw daarop voort.

- Delen in de app via het native deelmenu (navigator.share werkt in de WebView; alleen @capacitor/share voorstellen als dat echt nodig is).
- Universal Links (apple-app-site-association) en App Links (assetlinks.json): de link opent de app als die geïnstalleerd is, anders de webpagina met kaart, overzicht en downloadknop (zonder prijs of kooplink in de app, zie CAN_BUY_PREMIUM).
- Ook dagplannen uit de planner deelbaar maken, als dat nog niet kan.
- Open Graph-afbeelding met een kaartje van de route (next/og).
- Event "share_open" via lib/analytics.ts.

Maak eerst een plan en wacht op mijn akkoord.
```
