# CLAUDE.md — TulipDay

Instructies voor Claude Code. Lees dit bestand volledig voordat je iets wijzigt.

---

## Projectcontext

**TulipDay** is een Nederlandse, mobiel-first Progressive Web App voor het ontdekken van bloemenvelden en routes in de Bollenstreek. Doelgroep: toeristen en locals die de zeven kerndorpen rond Lisse/Keukenhof verkennen in het voorjaar. Kernervaring: swipe-based veldontdekking met real-time bloeistatus en een AI-dagplanner.

**Zeven kerndorpen:** Noordwijk · Noordwijkerhout · Hillegom · Lisse · Sassenheim · Voorhout · De Zilk

- **Framework**: Next.js 14 (App Router), TypeScript strict mode
- **Database**: Supabase (PostgreSQL + Storage + Realtime)
- **Kaarten**: MapLibre GL met OpenFreeMap-vectortegels (Positron, altijd licht, geen API-key); MapTiler alleen nog in de navigatiekaart
- **Routing**: BRouter (veldpaden) + OSRM (wegnavigatie)
- **Stijl**: Tailwind CSS + CSS custom properties voor theming
- **Mobile**: Capacitor voor iOS/Android builds
- **Talen**: 6 (nl, en, de, fr, es, zh) via next-intl
- **Betalingen**: Stripe voor premium, **alleen op de website**. In de app (iOS/Android) geen prijs, banner of kooplink: Apple en Google eisen daar hun eigen in-app aankoop. Gebruik `CAN_BUY_PREMIUM` uit `lib/premium.ts`; wie op de website kocht, heeft premium via zijn account ook in de app. In-app aankoop via RevenueCat volgt in een latere fase (1b) van het verdienmodel; tot dan geldt deze regel
- **Privacy**: wijzigt wat de app verstuurt of opslaat, werk dan `app/privacy/page.tsx`, `settings.privacy_*` (6 talen), `ios/App/App/PrivacyInfo.xcprivacy` en het privacylabel in App Store Connect bij

Zie `ARCHITECTURE.md` voor een volledig overzicht van de codebase.

---

## Brand

- **Primaire kleur**: `#E8102A` — tulpenrood. Dit is rood, **nooit roze (`#E8527A` is fout)**. Gebruik altijd `bg-tulip-500` of `var(--color-primary)`.
- **Logo**: glanzende rode tulp op rode afgeronde achtergrond, witte "TulipDay" tekst. Gebruik geen generieke bloemen-emoji als plaatshouder. App-pictogram: de tulp uit `public/logo.png`, vergroot tot 1024 × 1024 in `assets/icon-only.png` (vierkant, zonder afgeronde hoeken; iOS en Android ronden zelf af). Android: voorgrond is dat pictogram, achtergrond de effen kleur `ic_launcher_background`. Wijzig je die, genereer dan alle formaten opnieuw (iOS AppIcon, Android mipmaps, `store-assets/android/icon-512.png`).
- **Toon**: vriendelijk, toegankelijk, Nederlands. Alle UI-copy in het Nederlands.
- **Dark mode**: volledig ondersteund via `.dark` class op `<html>`. Gebruik altijd CSS vars (`var(--color-surface)`, `var(--color-text)`) voor achtergrond en tekst, nooit hardcoded licht/donker kleuren.

---

## Design system

Eén bron van waarheid: CSS-variabelen in `app/globals.css` (`:root` + `.dark`), gekoppeld in `tailwind.config.ts`. **Geen hex-kleuren in componenten** (uitzondering: MapLibre-stijlen, die geen CSS-variabelen lezen).

### Tokens (Tailwind-klassen)
| Soort | Klassen |
|---|---|
| Merk | `bg-primary`, `text-primary`, `bg-primary-subtle`, `text-on-primary`. Vlakken altijd #E8102A; `text-primary` gebruikt `--color-primary-text` (in dark mode #FF5A69, voor 4,5:1 contrast) |
| Corso | `bg-corso`, `text-corso`, `bg-corso-light` — eigen event-kleur van de Bloemencorso, niet het merkrood |
| Oppervlak | `bg-surface`, `bg-surface-2`, `bg-surface-3`, `bg-overlay` |
| Tekst | `text-ink`, `text-ink-2`, `text-ink-3` |
| Randen | `border-line`, `border-line-strong` |
| Status | `success`, `warning`, `danger`, `info` (bg/text). Alle tekst-tokens halen ≥ 4,5:1 op surface t/m surface-3 |
| Typografie | `text-display`, `text-title`, `text-headline`, `text-body`, `text-label`, `text-caption`; cijfers met `font-mono` (Inter, tabular-nums) |
| Schaduw | `shadow-sm/md/lg/sheet`, `shadow-card` |
| Beweging | `duration-fast/base/slow`, `ease-out-soft` |
| Touch | `min-h-touch`, `min-w-touch` (44px) |
| Safe area | `pt-safe`, `pb-safe`, `pb-safe-nav` (paginabodem onder navigatiebalk), `bottom-nav`, `bottom-above-nav` |

Fonts: **Inter** (tekst, cijfers) en **Plus Jakarta Sans** (`font-display`, alleen grote titels). `tulip-50…900` zijn warme roodtinten; gebruik bij voorkeur de semantische tokens.

### Basiscomponenten (`components/ui/`)
- `Button` (primary/secondary/ghost/danger, sm/md/lg, `loading`, `icon`) — **gebruik i.p.v. een losse `<button>`** voor acties
- `IconButton` (verplicht `aria-label`; surface/ghost/overlay/primary)
- `Card`, `Chip` (selecteerbaar), `Badge` (statisch, tonen), `BloomBadge`
- `BottomSheet` + `SheetHandle` — **elke sheet gebruikt deze** (vegen/Escape/focus-trap/safe area)
- `Skeleton` — skeletons i.p.v. spinners voor het laden van inhoud (spinner alleen ín knoppen)
- `EmptyState` — lege lijsten, geen resultaten, fout/offline (met "Opnieuw proberen")
- `toast` uit `Toast.tsx` (`toast.success/error/info`); `<Toaster>` staat al in de locale-layout

### Regels
- Haptiek via `lib/haptics.ts` (`tap`, `success`, `warning`) bij belangrijke acties; doet niets op het web.
- Touch targets minimaal 44px; elke icoonknop een `aria-label`; focus-ring `focus-visible:ring-primary`.
- Pagina's: kop met `pt-safe`, inhoud eindigt met `pb-safe-nav`. Vaste balken boven de navigatiebalk met `bottom-nav`.
- Geen permanente `transition` op `*` (maakt scrollen stroef); thema-wissel gebruikt tijdelijk `.theme-transition`.
- Geen emoji als icoon of plaatshouder — lucide-iconen of het logo (`/logo.png`). Ook niet in vertalingen.
- CSS-variabele-kleuren ondersteunen geen `/opacity`-modifier (`bg-success/20` werkt niet): gebruik een losse laag met `opacity-[0.15]`.
- Geen vaste UI-tekst in componenten of `lib/` — ook niet in labels die uit lib-functies komen (geef sleutels terug, zoals `scoreBand`, `weatherCondition`, planner-`reasons`).

---

## Wat er gebouwd is

### Core UI
- `SwipeCard` + `app/[locale]/discover` — veegkaarten (bereikbaar vanaf Velden), opslaan via `saved_items`
- **Bloeistatus** (`lib/bloomStatus.ts`): één set voor de hele app = `locations.bloom_status`: `early` → `blooming` → `peak` → `ending`. Labels `bloom.<status>`, kleuren `BLOOM_TONE`, sortering `BLOOM_RANK`. Partnerfases (`bloom_phase`) via `fromPartnerPhase`. Weergave altijd met `BloomBadge`.
- **Bloei melden**: `reportBloom()` → Supabase-functie `report_bloom` (migratie `20261124000000`), controleert status, seizoen (alleen februari t/m mei, migratie `20261205000000`; de app verbergt de knop daarbuiten via `isBloomSeason`) en limiet per gebruiker en logt in `bloom_updates` (source `user`). Zonder nieuwe melding schuift de status elke nacht door (`advance_bloom_status`, migratie `20261205000007`): early → blooming na 5 dagen, → peak na 4, → ending na 5, daarna na 7 dagen leeg; elke regel in `bloom_updates` zet de klok op nul, automatische stappen loggen met source `system`. Op 1 juni maakt pg_cron alle bloeistatussen leeg (`clear_bloom_status`). De app schrijft nooit zelf in `locations`.
- **Bloeivoorspelling** (`lib/bloomForecast.ts`, tabel `bloom_forecasts`, migratie `20261206000006`): graaddagen vanaf 1 februari (Open-Meteo, daarna KNMI-maandgemiddelden; drempels tulp 500, hyacint 400, narcis 300), bijgesteld met meldingen van de laatste 10 dagen (veld zelf ×2, velden ≤ 3 km minder). Betrouwbaarheid low/medium/high. Dagelijks in het seizoen via Vercel Schedule `bloom-forecast` → `app/api/cron/bloom-forecast` (`CRON_SECRET`). Weergave met `BloomForecastLine`, kaartfilter `best_week`, planner telt een verwachte piek vandaag/morgen mee (`isPeakSoon`).
- `BottomNavigation` — tabs: Kaart / Plan / Velden / Saved / Profiel

### Data (Supabase)
- **277 locaties** in de `locations` tabel (bloemenvelden, attracties, horeca, fietsverhuur, parkeren)
- **Locatielabels** (`locations.tags`, type `LocationTag`, migratie `20261206000002`): vaste lijst naast `category` (onderwerp, `kids`, `dogs`, `free`, `indoor`, `spring_only`, `iconic`). Nieuwe label = CHECK-regel én type bijwerken
- **Vertaalde beschrijvingen** (`location_translations`, `route_translations`, migraties `20261215000005`–`…10`): `locations`/`routes` bevatten het Nederlands, deze tabellen de vijf andere talen. Lezen met `useTranslated` (client) of `fetchTranslations`/`withTranslation` (`lib/contentTranslations.ts`); ontbreekt een vertaling, dan blijft het Nederlands staan. Wijzigt de Nederlandse tekst, dan maakt een trigger de vertaling van dat veld leeg: **lever bij elke nieuwe of gewijzigde beschrijving de vijf vertalingen mee in dezelfde migratie, ná de wijziging**. Titels en straatnamen blijven Nederlands
- **Routes** in de `routes` tabel met BRouter-gesnapped `geometry_points` (`[lat, lng][]`)
- **Google-reviews** (`components/ui/GoogleReviews.tsx`, `app/api/reviews`): alleen attracties en horeca, alleen op de locatiepagina. Live via Places API (New) met `GOOGLE_PLACES_API_KEY` (server); Google staat alleen opslag van de place ID toe (`locations.google_place_id`, migratie `20261213000003`, leeg = geen reviews; alleen invullen na controle van naam en adres, automatisch zoeken koppelt verkeerd). Nooit score of reviews opslaan of cachen; vermelding "Google Maps" en naam van de schrijver verplicht
- **UGC foto-upload** systeem — gebruikers kunnen veldfotos uploaden
- Bloeistatus wordt real-time bijgehouden via de community

### Verdienmodel (seizoen 2027)
- **Bezoekers**: seizoenspas €7,99 (geldig tot het einde van het bloeiseizoen) en dagpas €2,99 (geldig tot 23:59 Europe/Amsterdam, het hele jaar te koop). Weergaveprijzen alleen in `lib/premium.ts` (`SEASON_PASS_PRICE`, `DAY_PASS_PRICE`); het echte bedrag staat in Stripe (`STRIPE_PRICE_SEASON_PASS`, `STRIPE_PRICE_DAY_PASS`). Nooit een vaste einddatum in teksten: "tot het einde van het bloeiseizoen".
- **Seizoen** (`seasons`, migratie `20261208000000`): `year`, `starts_at`, `ends_at`, `is_active` (max. één actief = het seizoen dat verkocht wordt). Enige plek voor de passeizoen-datums; lezen via `lib/season.ts` (`fetchActiveSeason`, `isWithinSeason`, `endOfDayAmsterdam`). Staat los van de bloeilogica (`isBloomSeason`, februari t/m mei).
- **Passen** in `entitlements`: `product` `season_pass` (geldig zolang `season` = actieve jaar en vóór einde `ends_at`) of `day_pass` (met `valid_until`). Alleen de server schrijft (Stripe-webhook). Status via RPC `my_active_pass()`; de client cachet de vervaltijd (`tulipday_premium_until`).
- **Partnerpakketten** (`partner_subscriptions`, migratie `20261209000000`): per partner en seizoen één rij met `tier` (`basis`|`plus`|`premium`), `list_price_cents`, `discount_percent`, `amount_cents` (generated), `is_founding`, `paid_at`, `starts_at`/`ends_at`, `invoice_ref`. Prijzen (Basis €149, Plus €349, Premium €699) en founding-korting (50%, alleen 2027) in `lib/partnerPackages.ts`; de server zet de lijstprijs, nooit de client. Alleen admin schrijft (`app/admin/package-actions.ts`, tab Pakketten); partners lezen hun eigen rij via RLS. Partners betalen per factuur, buiten de app.
- **Weergave**: alleen via de view `partner_listings` (actief, betaald en vandaag binnen de looptijd; verlopen verdwijnt vanzelf, geen cron). Lezen met `loadPartnerListings`/`usePartnerListings` (`lib/partnerListings.ts`). Een partnerlocatie zonder pakket blijft gewone inhoud. Plus/Premium: label `PartnerBadge`, max. 1 uitgelichte kaart per 8 in de veegfeed (`interleaveFeatured`, alleen filter "alles"), routes tot 500 m. Premium: bovenaan horeca/fietsverhuur (`premiumFirst`) en aanbieding (`partners.offer_text`, max. 140 tekens, `PartnerOffer`), die de partner opslaat via `app/api/partner/offer` (bearer-token, controleert actief Premium).
- **Volgende fases**: bundelpas €2,50 per pas, affiliate 10%.

### Planner-module (`app/[locale]/plan/`)
- **PlannerFlow** — 5-staps geanimeerde vragenflow: Groep → Tijd → Vervoer → Vibes → Tempo
- **Scoring-engine** (`lib/planner/scoring.ts`) — profiel-gebaseerd, `matchScore` per locatie; `isCandidate` laat parkeren/fietsverhuur, speeltuinen, plekken die vandaag dicht zijn en `spring_only`-plekken om te bezoeken buiten februari t/m mei (`isOutOfSeason`, ook in het pauzevoorstel; velden langs de weg blijven) weg; met wensen verschijnt `needs_few` bij < 3 stops of een dag korter dan 60% van het budget
- **Route-optimizer** (`lib/planner/routeOptimizer.ts`) — plekken waar binnen het budget geen andere plek bij te halen is doen niet mee; eerst één ankerstop per gekozen vibe (elk aangevinkt onderwerp komt aan bod, tenzij het tijdsbudget het onmogelijk maakt), daarna aanvullen met topscorers in de buurt (afstandsstraf per vervoer, max 2 per dorp, max 8 stops); volgorde via nearest-neighbor TSP + 2-opt; max. eetstops per dag `2h`/`half` 1, `full` 2 (`MAX_FOOD_STOPS`); daarna schuift een eetstop naar 12:00–13:00, niet als eerste stop en niet twee achter elkaar (`placeLunch`, niet bij `2h`, binnen het budget)
- **Results-pagina** (`app/[locale]/plan/results/page.tsx`) — tijdblokken, "Waarom voor jou"-chips
- **Opslag**: `PlannerProfile` in `localStorage` onder `PLANNER_PROFILE_KEY`
- **Snelheidsprofielen (min/km):** `walking: 12, cycling: 4, car: 2`; afstand = hemelsbreed × 1,3 (omwegfactor), auto + 5 min parkeren per stop. Route loopt van eerste naar laatste stop (geen lus)
- **Tijdsbudgetten (min):** `2h: 120, half: 240, full: 420`
- **Bezoektijden (min):** normaal `flower_field 25, photo_spot 20, attraction 45, food 50`; bij `2h` korter (`15, 10, 30, 30`) zodat alle gekozen vibes passen; daarna × tempo (`relaxed 1.25, normal 1, active 0.8`), afgerond op 5 min

### Navigatie-module (`app/[locale]/navigate/`)
- **Ingangen**: `?slug=` (presetroute), `?generated=true` (planner, localStorage), `?dest=lat,lng&name=&mode=` ("Navigeer hierheen" in `LocationSheet` en op de locatiepagina). Google/Apple Maps alleen als terugvaloptie (`MapsPickerSheet`); **nooit Komoot**.
- **Kern in `lib/navigation/`** (pure functies, getest in `__tests__/navigation.test.ts`): `geometry.ts` (`buildLine`, `project`, `pointAt`, `bearingAt`; alles `[lng, lat]`), `maneuvers.ts`, `tracker.ts` (`trackFix`), `heading.ts`, `motion.ts`, `osrm.ts`, `wakeLock.ts`.
- **Afslagen**: presetroutes → `deriveManeuvers` uit de eigen BRouter-lijn (klopt altijd met wat er getekend is, geen straatnamen). Planner, aanrijden, terugleiden en losse bestemming → OSRM-stappen via `fromOsrmSteps` (met straatnaam). De Supabase-lijn wordt nooit door OSRM vervangen.
- **Voortgang** langs de lijn (`along` in meters), niet "dichtstbijzijnde afslagpunt". Zoeken in een venster rond de vorige plek, zodat rondjes niet naar de finish springen. Voortgang schuift niet op bij een fix > 50 m nauwkeurigheid (`POOR_ACCURACY_M`), niet verder dan 40 m/s × tijd sinds de vorige fix, en gaat alleen terug als je koers > 120° tegen de route in staat, of na 2 fixes op rij die niet bij de vastgehouden plek passen (dan ook verder terug zoeken, tot 400 m). Na 5 zulke fixes opnieuw over de hele lijn zoeken. Een eerste fix > 50 m nauwkeurigheid wordt overgeslagen; het zoekvenster groeit alleen vanaf de laatste betrouwbare fix (niet bij stilstand). `project` geeft bij een bekende koers voorrang aan het stuk lijn dat jouw kant op loopt (heen-en-terugpaden).
- **Off-route** (`trackFix`): na 2 fixes op rij (`OFF_ROUTE_FIXES`) die óf > 30 m (`OFF_ROUTE_M`) én verder dan 2× de GPS-nauwkeurigheid van de lijn liggen, óf > 15 m eraf met een GPS-koers > 50° anders dan de route (alleen bij nauwkeurigheid ≤ 25 m en snelheid ≥ `MODE.courseSpeed`; zonder koers van het toestel uit twee fixes, maar niet als het toestel zegt dat je langzamer gaat). Dan OSRM-"leg" terug naar de route (iets vóór je), met je rijrichting als `bearings`, zodat hij niet met keren begint (lukt dat niet, dan zonder). Max. 1× per 4 s, na een mislukte poging 12 s. Het terugkeerpunt wordt gezocht tot 1500 m voorbij de laatste voortgang (`REJOIN_SEARCH_M`). Een leg (aanrijden/terugleiden) begint bij je echte positie; terug op de hoofdroute of aan het eind → leg los. GPS met `maximumAge: 0`.
- **Kaart** (`NavigationMap`): de stip rijdt per frame (`requestAnimationFrame`) door op de laatste snelheid (max. 2 s na een fix), ook naast de route, en wordt zacht bijgestuurd (`lib/navigation/motion.ts`); staat hij iets te ver vooruit, dan rijdt hij langzamer in plaats van te stoppen of terug te schuiven. Gladmaken van positie, richting, zoom en kanteling gaat op tijd (`smooth(dt, tau)`), niet per frame. Camera via `jumpTo` (heading-up, pitch 55, zoom per vervoer, dichterbij bij een afslag); niet op `isStyleLoaded()` wachten (die is false zolang er tegels laden). Handmatig schuiven → knop "Hercentreer". Routelijnen via `addRouteLayers`/`setRouteLines`, stops als symboollaag met `pin-<category>`.
- **Kompas** (`lib/compass.ts`, keuze en demping in `lib/navigation/heading.ts`): lopend ligt de kijkrichting van de telefoon boven, op de fiets alleen (bijna) stilstaand, in de auto nooit; anders de lijn (`MODE.lookAhead` meter vooruit) of de rijrichting als je naast of tegen de route in rijdt. iOS-app: `startHeading` in de eigen plugin, zonder extra toestemming; Android: `deviceorientationabsolute`; Safari op iPhone vraagt toestemming na een tik (knop `navigation.compass_enable`). Onnauwkeuriger dan 40° telt niet. De koers gaat via een ref naar de kaart, niet via state, en blijft op het toestel.
- **Tekenwerk**: `pixelRatio` begrensd op 2. 3D-gebouwen of huisnummers verbergen en het scherm opsplitsen per GPS-fix leverden bij meten op een Mac niets op.
- **GPS in de iOS-app**: `navigator.geolocation` wordt daar bij het laden omgezet naar de eigen plugin `ios/App/App/NativeLocationPlugin.swift` (CoreLocation) via `lib/nativeGeolocation.ts` (`<NativeGeolocation />` in `app/layout.tsx`). Anders vraagt WebKit na iOS nog een tweede keer om toestemming, als "localhost". Gewoon `navigator.geolocation` blijven gebruiken; web en Android ongewijzigd. De plugin laat ongeldige en oude (> 10 s) fixes weg, geeft een koers met `courseAccuracy` > 30° als null door en zet `activityType` per vervoer via `setNavigationActivity`.
- **Spraak** (Web Speech, `lib/speech.ts`): vooraankondiging ("Over 200 meter: …") en bij de afslag; afstanden per vervoer in `MODE`, bij hoge snelheid minstens 25 s resp. 7 s vooruit. Volgt de afslag erna binnen 2× `near`, dan wordt die meteen meegezegd (`navigation.voice_then`). Aankomst bij een stop telt alleen bij GPS ≤ 50 m nauwkeurigheid. Aankomsttijd: geplande snelheid, steeds meer bijgestuurd door het gemeten tempo (`lib/navigation/pace.ts`, korte stilstand telt mee, pauzes > 1 min niet). Melding + spraak bij een naderend bloemenveld. Scherm aan via de Screen Wake Lock API.
- **Historische weetjes** (`lib/navigation/history.ts`, tabel `history_facts`, migraties `20261206000007`/`…08`): titel/tekst per taal in jsonb. `kind = place`: verschijnt als de plek binnen `MODE.historyAhead` vóór je langs de hoofdroute ligt en ≤ `radius_m` van de route ("Wist je dat… · over 300 m"); `kind = area` (dorp/streek): binnen `radius_m` van het middelpunt. Max. één per 3 min, niet bij GPS > 75 m, in de auto pas bij stilstand. Kaartje `HistoryFactCard`.
- **Bloeiende velden op de kaart** (`lib/navigation/bloomFields.ts` + `bloomLayers.ts`): alle bloemenvelden ≤ 150 m van de hoofdroute met status `blooming` of `peak` krijgen een getekend tulpenveldje naast de weg (van een veld is alleen een punt bekend, geen perceelgrens). Nooit over de routelijn; past het nergens, dan geen veldje. Sterkte = hemelsbrede afstand van de stip tot het veld, van 0 op `MODE.bloomFrom` tot vol op 40 m, via feature-state `k` (niet elk frame `setData`). In de auto zijn veldjes 1,6× zo groot (`MODE.bloomScale`), want de kaart is daar verder uitgezoomd. Nadert er een bloeiend veld dat geen stop is: dezelfde melding als bij een stop, max. één per 2 min en één per veld; komt de route er vaker langs, dan bij de eerste keer die nog voor je ligt (`passes`).
- **Events** via `lib/analytics.ts`: `nav_start`, `nav_stop`, `nav_reroute`, `nav_finish` (geen PostHog/Sentry in de code).
- Bloeistatus melden onderweg

### Kaart (`components/map/`, `lib/map*.ts`)
- **Stijl** (`lib/mapStyle.ts`): `style: MAP_STYLE` + `tintMap(map)` direct na `new maplibregl.Map`. De kaart blijft **altijd licht**, ook in dark mode (keuze van de eigenaar). Eigen tekstlagen gebruiken `MAP_FONT_BOLD` (OpenFreeMap levert alleen Noto Sans).
- **Routelijnen** (`lib/mapLayers.ts`): altijd via `addRouteLayers` + `setRouteLines` (één bron per kaart, casing, richtingspijlen, start/finish). `selected: true` = merkrood, anders gedimd.
- **Iconen** (`lib/mapIcons.ts`): `addMapIcons(map)` ná het toevoegen van de lagen en zonder erop te wachten; symbolen verschijnen zodra de iconen er zijn. Categoriemarkers zijn `pin-<category>`, met een gekleurde cirkellaag eronder als vangnet. Kleuren als hex in `CATEGORY_COLOR`/`MAP_PRIMARY` (MapLibre leest geen CSS-variabelen).
- **Sheets boven de kaart**: `LocationSheet` en `RouteSheet` op `BottomSheet` met `modal={false}`, zodat de kaart bedienbaar blijft.
- **Camera**: `fitBounds` met padding voor filterbalk en sheet; voor één punt `easeTo` met `offset` (padding in `easeTo` blijft op de kaart hangen).
- Routegeometrie uit Supabase wordt ongewijzigd getekend (al BRouter-gesnapt); niet opnieuw via OSRM snappen.

### Route-module (`app/[locale]/routes/`)
- Preset routes uit Supabase, BRouter-geometrie
- `geometry_points` opgeslagen als `[lat, lng][]`, omgezet naar `[lng, lat][]` voor MapLibre
- Migratiescript: `scripts/migrate-routes-brouter.ts`

---

## Codeconventies

### Bestandsnamen en mappen
- React components: `PascalCase.tsx` (`RouteCard.tsx`)
- Pagina's en layouts: lowercase (`page.tsx`, `layout.tsx`)
- Utility/lib bestanden: `camelCase.ts` (`bloomStatus.ts`)
- Mappen: `kebab-case` (`active-route/`, `bloom-demo/`)
- Supabase migrations: `YYYYMMDDHHMMSS_beschrijving.sql`

### Import volgorde (strikt aanhouden)
```tsx
// 1. React + Next.js
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

// 2. Externe libraries
import maplibregl from "maplibre-gl";
import { Heart, MapPin } from "lucide-react";

// 3. Interne lib/utilities
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n-context";

// 4. Interne components
import { RouteCard } from "@/components/ui/RouteCard";

// 5. Types
import type { Route, Location } from "@/lib/types";
```

### TypeScript
- Strict mode is aan. Geen `any` tenzij onvermijdelijk (dan voeg een comment toe).
- Gebruik `type` voor simpele objectvormen, `interface` voor uitbreidbare contracten.
- Exports: named exports voor components en utilities, default export voor pagina's (`page.tsx`).
- Geen `as unknown as X` tenzij het werken met Supabase-responses dit vereist (bestaand patroon).

### React & Next.js
- Voeg `"use client"` toe bovenaan elk bestand dat browser-APIs, hooks, of event handlers gebruikt.
- Server components zijn de standaard; maak alleen client components als het echt nodig is.
- Gebruik `next/image` altijd voor `<img>` met bekende afmetingen.
- `dynamic(() => import(...), { ssr: false })` voor MapLibre en andere browser-only libraries.

### Styling
- **Tailwind first**: gebruik utility classes voor layout, spacing, typografie.
- **CSS vars voor thema-kleuren**: gebruik `style={{ color: "var(--color-text)" }}`, nooit hardcoded `#1A1A18`.
- Uitzondering: brand-kleuren via Tailwind tokens (`bg-tulip-500`, `text-forest-600`).
- Geen inline `style` voor wat ook met Tailwind kan.
- Animaties via Framer Motion (`framer-motion`) of Tailwind transitions — geen eigen CSS keyframes.

### Supabase queries
- Gebruik altijd de lazy singleton: `import { supabase } from "@/lib/supabase"`.
- Server actions in `app/admin/` en route handlers in `app/api/` gebruiken `createAdminClient()` uit `lib/supabase-admin.ts` (service role) — nooit de publieke client in server actions.
- Voeg altijd `.eq("is_active", true)` toe bij queries op `locations` en `routes`.

### Coördinaten
- Supabase slaat `geometry_points` op als `[lat, lng][]`.
- MapLibre en GeoJSON verwachten `[lng, lat][]`. **Altijd omzetten bij het laden.**
- BRouter API: `lonlats=lng,lat|lng,lat` (longitude eerst).
- OSRM API: `lng,lat;lng,lat` (longitude eerst).

### i18n
- Gebruik altijd `const { t } = useT()` voor zichtbare tekst in de UI.
- Voeg nieuwe sleutels toe aan `messages/nl.json` (leading taal) én de andere 5 JSON-bestanden.
- Afstanden, getallen en datums in de taal van de app: `formatKm`/`formatDistance` (`lib/routeLabels.ts`) en `toLocaleDateString(locale)`, nooit vast `nl-NL`.
- Hardcoded Nederlandse tekst is toegestaan in admin (`/admin`) — dat paneel is niet vertaald.

### Iconen
- Gebruik uitsluitend `lucide-react`. Geen andere icon-libraries toevoegen.

---

## Toegestane libraries (reeds aanwezig)

| Library | Gebruik |
|---------|---------|
| `next` + `react` | Framework |
| `@supabase/supabase-js` | Database, storage, realtime |
| `maplibre-gl` | Kaarten |
| `framer-motion` | Animaties |
| `lucide-react` | Iconen |
| `next-intl` | Vertalingen |
| `stripe` + `@stripe/stripe-js` | Betalingen |
| `react-image-crop` | Foto bijsnijden |
| `browser-image-compression` | Foto comprimeren |
| `web-push` | Push notificaties |
| `@capacitor/*` | iOS/Android (o.a. `@capacitor/haptics`) |
| `react-hot-toast` | Toasts (alleen via `components/ui/Toast.tsx`) |
| `tailwindcss` | Styling |

**Voeg geen nieuwe dependencies toe zonder overleg.** Controleer altijd eerst of het probleem op te lossen is met bestaande libraries.

---

## Regels voor Claude

### Scope
- **Wijzig nooit meer bestanden dan strikt nodig voor de taak.** Een bugfix in één component vereist geen refactor van aangrenzende bestanden.
- **Geen refactors buiten de gevraagde scope.** Als je iets opvalt, benoem het — maar pas het niet aan tenzij gevraagd.
- **Geen speculatieve abstracties.** Maak geen helpers, hooks, of utilities "voor later gebruik". Code voor de taak die er nu is.

### Hergebruik
- Controleer altijd `lib/types.ts` voor bestaande types voordat je nieuwe aanmaakt.
- Controleer `lib/` op bestaande utilities (weer, bloom, sessie, routing) voor je iets nieuws schrijft.
- Gebruik de `useT()` hook voor tekst — voeg geen eigen vertalingslogica toe.

### Bij twijfel
- **Vraag eerst, code daarna.** Als een taak meerdere aanpakken heeft met verschillende trade-offs, leg de opties voor voordat je begint.
- Meld het als een wijziging raakt aan bekende technische schuld (zie `ARCHITECTURE.md` §5).

### Altijd doen
- Bloeistatus tonen op kaart- en swipe-elementen.
- ODbL-licentie respecteren bij elke OSM-datagebruik; `© OpenStreetMap contributors` attributie weergeven bij routedata.
- TypeScript strict — geen `any`, geen `ts-ignore`.
- Mobile-first: test op ~390px viewport.

### Nooit doen
- API keys hardcoden in code of commits.
- `#E8527A` (roze) gebruiken als merkkleur.
- ANWB / RouteYou / Komoot-data kopiëren (geen licentie).
- Nieuwe npm-dependencies toevoegen zonder overleg.

### Commits en deployment
- Commit en push **altijd direct** na het afronden van een taak. Vercel deployt automatisch vanuit `main`.
- Commit messages in het **Nederlands**, conventional commits formaat:

```
feat: voeg bezienswaardigheden-sectie toe aan routedetail
fix: herstel geometrie fotografen-route
chore: verwijder ongebruikte routes zonder GPX-bron
refactor: verplaats locatie-fetch naar parent component
```

- Staged bestanden: voeg specifieke bestanden toe (`git add pad/naar/bestand`), nooit `git add -A` of `git add .`.

---

## Acceptance criteria planner

- Vragenflow afrondbaar binnen 30 seconden (5 stappen).
- Route gegenereerd in <2s na vragenflow.
- Geen 2 opeenvolgende stops in ver uiteen gelegen dorpen bij `transport=walking`.
- Bij `vibes=['bloemen']`: `flower_field` met `peak` bloom krijgt hoogste score.
- Totale reistijd + bezoektijd ≤ gekozen tijdsbudget.
- Geen TypeScript errors, geen ESLint warnings.

---

## Commando's

```bash
# Ontwikkeling
npm run dev                # Start lokale dev server op :3000

# Build
npm run build              # Productie build (web)
npm run build:mobile       # Capacitor build (iOS/Android) via scripts/build-mobile.mjs

# Lint & typecheck
npm run lint               # ESLint
npx tsc --noEmit           # TypeScript typecheck zonder build

# Mobile
npm run cap:ios            # Open Xcode
npm run cap:android        # Open Android Studio
npm run cap:sync           # Sync web assets naar native

# Scripts
npx tsx --env-file=.env.local scripts/migrate-routes-brouter.ts --live
```

Unit-tests: `npx vitest run` (in `__tests__/`). Controleer UI-wijzigingen daarnaast handmatig op ~390px, licht én donker.

---

## Supabase migrations

Nieuwe database-wijzigingen gaan altijd via een migratiebestand:

```
supabase/migrations/YYYYMMDDHHMMSS_beschrijving.sql
```

- Gebruik oplopende nummers binnen dezelfde dag: `20260505000000_`, `20260505000001_`, ...
- Gebruik `ON CONFLICT (slug) DO NOTHING` alleen bij initiële seed-inserts. Gebruik `UPDATE` als je bestaande rijen wilt overschrijven.
- Voer migrations uit in de Supabase SQL Editor, niet via de CLI (project heeft geen lokale Supabase setup).
- **Na aanmaken**: kopieer de SQL naar het klembord (`pbcopy`) en geef een seintje.

---

## Omgevingsvariabelen (.env.local)

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_MAPTILER_KEY=...
STRIPE_SECRET_KEY=...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=...
STRIPE_PRICE_SEASON_PASS=price_...
STRIPE_PRICE_DAY_PASS=price_...
GOOGLE_PLACES_API_KEY=...
```
