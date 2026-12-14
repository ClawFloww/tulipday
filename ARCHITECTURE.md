# TulipDay — Architectuur

Mobiel-first Next.js applicatie voor bloemenvelden en routes in de Bollenstreek. Ondersteunt 6 talen, live bloemstatus via crowdsourcing, weer-integratie, en iOS/Android via Capacitor.

---

## 1. Folderstructuur

```
tulipday/
├── app/                        # Next.js 14 App Router
│   ├── layout.tsx              # Root layout: fonts, anti-FOUC thema-script
│   ├── page.tsx                # Splash screen (taalenselectie)
│   ├── globals.css             # CSS design tokens, theming, utility classes
│   ├── [locale]/               # Alle gelocaliseerde pagina's
│   │   ├── layout.tsx          # Locale layout: BottomNavigation + PageTransition
│   │   ├── home/               # Home feed (locaties, routes, weer)
│   │   ├── map/                # Kaartweergave (dynamic import, SSR disabled)
│   │   ├── routes/             # Routesoverzicht + [slug] detailpagina
│   │   ├── route/custom/       # Gedeelde aangepaste routes
│   │   ├── discover/           # Swipe-kaarten discovery
│   │   ├── location/[slug]/    # Locatiedetailpagina
│   │   ├── saved/              # Opgeslagen items (per account)
│   │   ├── settings/           # App-instellingen
│   │   ├── weather/            # Weerdetailpagina
│   │   ├── onboarding/         # Onboarding flow bij eerste gebruik
│   │   ├── premium/            # Premium pagina + Stripe checkout
│   │   ├── corso/              # Live bloemencorso tracking
│   │   ├── bloom-demo/         # Bloemstatus demo
│   │   ├── active-route/       # Route-navigatie in uitvoering
│   │   ├── fietsroutes/        # Knooppuntenroutes
│   │   ├── search/             # Zoekpagina (nieuw)
│   │   └── error.tsx           # Error boundary
│   ├── admin/                  # Admin panel (wachtwoord-beschermd, geen [locale])
│   │   ├── page.tsx            # Volledig admin UI: CRUD + fotomodernisering
│   │   ├── corso-fotos/        # Aparte admin pagina voor corsofoto-moderatie (nieuw)
│   │   ├── actions.ts          # Next.js server actions voor database CRUD
│   │   └── photo-actions.ts    # Fotomodernisering server actions
│   └── api/                    # Next.js API routes
│       ├── corso/photos/       # Corso foto upload + ophalen
│       ├── premium/checkout/   # Stripe checkout sessie aanmaken
│       ├── premium/webhook/    # Stripe webhook verwerking
│       └── push/               # Web Push registratie + versturen
├── components/                 # Herbruikbare React components
│   ├── BottomNavigation.tsx    # 5-tabs navigatiebalk (globaal)
│   ├── FilterChips.tsx         # Filterknoppen
│   ├── SwipeCard.tsx           # Tinder-style swipe cards
│   ├── UnsplashPhotoFeed.tsx   # Unsplash stockfoto-feed (nieuw)
│   ├── ui/                     # Generieke UI-bouwstenen
│   ├── bloom/                  # Bloemstatus-gerelateerde components
│   ├── corso/                  # Bloemencorso components
│   ├── map/                    # Kaart components (MapLibre GL)
│   ├── routes/                 # Route-specifieke components
│   └── weather/                # Weer components
├── hooks/                      # Custom React hooks
├── lib/                        # Gedeelde utilities, data, clients
├── messages/                   # i18n vertalingen (nl, en, de, fr, es, zh)
├── i18n/                       # next-intl configuratie
├── middleware.ts               # i18n routing middleware
├── supabase/migrations/        # 36 incrementele database migrations
├── __tests__/                  # Vitest unit tests (9 bestanden) — nieuw
├── vitest.config.ts            # Vitest configuratie — nieuw
├── public/                     # Statische bestanden
├── icons/                      # Custom SVG icons
└── constants/                  # Gedeelde constanten (legal.ts)
```

---

## 2. React Components

### Navigatie & Layout

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `BottomNavigation.tsx` | 5-tab navigatie onderaan (Ontdek, Routes, Velden, Opgeslagen, Profiel). Detecteert actieve tab via `usePathname()`. Spring-animaties via Framer Motion. | `app/[locale]/layout.tsx` |
| `components/ui/PageTransition.tsx` | Fade-in animatie bij pagina-overgang | `app/[locale]/layout.tsx` |
| `components/ui/AppTour.tsx` | Onboarding tour (Joyride-stijl) | `app/[locale]/home/` |
| `components/ui/ThemeToggle.tsx` | Toggle-knop tussen licht en donker thema, gebruikt `useTheme` | `settings/` |

### Home & Discovery

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `app/[locale]/home/page.tsx` | Feed met aanbevolen locaties, routes, en weerskaart. Filtert op onboarding-voorkeuren. **587 regels** — zie hotspots. | Direct als pagina |
| `app/[locale]/discover/page.tsx` | Swipe-kaarten (batch van 20). Gefilterd op bloemstatus, afstand, categorie. | Direct als pagina |
| `app/[locale]/search/page.tsx` | Zoekpagina: realtime zoeken op naam over locaties en routes (219 regels). | Direct als pagina |
| `components/SwipeCard.tsx` | Individuele swipe-kaart. Accepteer/afwijzen met drag-gesture. | `discover/page.tsx` |
| `components/UnsplashPhotoFeed.tsx` | Toont extra Unsplash-foto's via `/api/photos` (sleutel blijft op de server). Foto's rechtstreeks van Unsplash, met links naar fotograaf en Unsplash (API-regels). | Locatiedetail |

### Locaties

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `app/[locale]/location/[slug]/` | Locatiedetail: foto-galerij, bloemstatus, openingstijden, routebeschrijving-link. | Directe navigatie |
| `components/ui/LocationCard.tsx` | Kaartje voor een locatie in lijstweergave: foto, categorie-badge, bloemstatus. | `home/`, `discover/`, `map/` |
| `components/ui/LocationPhotoGallery.tsx` | Foto-galerij met upload-mogelijkheid. Beheert upload-flow via Supabase Storage. | Locatiedetail |
| `components/ui/PhotoUploadSheet.tsx` | Bottom sheet voor foto uploaden: camera/galerij keuze, bijsnijden, comprimeren, uploaden. **451 regels** — zie hotspots. | `LocationPhotoGallery` |
| `components/ui/PremiumGate.tsx` | Blokkeert premium features: toont upgrade-prompt. Gratis limiet: 10 locaties. | Diverse pagina's |

### Routes

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `app/[locale]/routes/page.tsx` | Routeoverzicht met filters (type, featured). Premium gate na 2 routes. | Direct als pagina |
| `app/[locale]/routes/[slug]/RouteDetailClient.tsx` | Routedetail: cover, kaart, stops, bezienswaardigheden onderweg (1 km buffer). **642 regels** — zie hotspots. | `routes/[slug]/page.tsx` |
| `components/routes/RouteListScreen.tsx` | Lijst-weergave van routes met filteropties. | `routes/page.tsx` |
| `components/ui/RouteCard.tsx` | Kaartje voor een route: cover, afstand, duur, type-icoon. | `home/`, `routes/` |
| `components/routes/RouteFilters.tsx` | Filter-UI voor routetype. | `routes/page.tsx` |
| `components/routes/ActiveRouteMap.tsx` | Kaart tijdens actieve navigatie met live GPS. | `active-route/` |
| `components/routes/RouteBloomScore.tsx` | Visualiseert bloom-score van een route. | Routedetail |
| `components/routes/RouteMapPreview.tsx` | Statische kaartpreview voor een route. | `RouteCard` |
| `components/map/RouteMiniMap.tsx` | Kleine kaart in RouteCard. | `RouteCard` |
| `app/[locale]/route/custom/[shareId]/` | Gedeelde route (geen account vereist): toont waypoints + navigatieopties. | Directe navigatie via share-link |
| `components/routes/GeneratedRouteCard.tsx` | Kaartje voor AI-gegenereerde routes met bloom-score en moeilijkheid (138 regels). | `fietsroutes/` |
| `components/routes/BloomRouteComparison.tsx` | Vergelijkt bloom-scores van meerdere routes naast elkaar (83 regels). | `fietsroutes/` |
| `components/routes/RouteAlternativeSuggestion.tsx` | Suggereert alternatieve routes op basis van huidige selectie (75 regels). | Routedetail |

### Kaart

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `components/map/MapView.tsx` | Volledige kaartweergave (MapLibre GL). Markers voor alle locatiecategorieën. Geclusterd op zoom. Filterpaneel. **944 regels** — grootste component, zie hotspots. | `map/page.tsx` (SSR disabled) |
| `RouteInteractiveMap` (in `RouteDetailClient.tsx`) | Kaart met routelijn + genummerde stops + locatiemarkers. Klikbare markers openen info-sheet. Ontvangt locaties als prop van parent. | Geïntegreerd in `RouteDetailClient` |

### Weer

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `components/weather/WeatherCard.tsx` | Grote weerskaart: temperatuur, wind, neerslag, fiets- en wandelscore. | `home/`, `weather/` |
| `components/weather/WeatherCompact.tsx` | Compacte weersindicator voor in overzichten. | `routes/page.tsx` |
| `components/weather/WeatherForecast.tsx` | 7-daagse voorspelling als horizontale strip. Markeert beste fietsdag. | `weather/page.tsx` |
| `components/weather/WeatherBanner.tsx` | Kleine banner met huidig weer + score. | `home/` |
| `components/weather/LocationPermissionCard.tsx` | Kaart die GPS-toestemming vraagt voor lokale weersdata. | `home/` |

### Bloemstatus (Bloom)

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `components/ui/BloomBadge.tsx` | Kleurgecodeerde badge (vroeg/bloeiend/piek/eindigend). | Locatiekaarten |
| `components/bloom/BloomStatusBadge.tsx` | Uitgebreide statusbadge met icoon en label. | Locatiedetail |
| `components/bloom/BloomStatusPrompt.tsx` | Vraagt gebruiker om bloemstatus bij te dragen na locatiebezoek. | Locatiedetail |
| `components/bloom/BloomStatusFollowUp.tsx` | Vervolgvraag na bijdrage. | `BloomStatusPrompt` |
| `components/bloom/ContributorReward.tsx` | Bedankt-animatie na bijdrage. | `BloomStatusPrompt` |
| `components/bloom/NotificationPreferences.tsx` | Opt-in voor bloom-alerts via Web Push. | `settings/` |

### Bloemencorso

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `components/corso/CorsoLiveBanner.tsx` | Live timing banner: actief op 3e zaterdag april. | `home/`, `corso/` |
| `components/corso/CorsoFeed.tsx` | Real-time feed van goedgekeurde corsofoto's (329 regels). | `corso/page.tsx` |
| `components/corso/CorsoPhotoModal.tsx` | Volledig scherm fotomodal voor corsofeed. | `CorsoFeed` |
| `components/corso/CorsoUploadSheet.tsx` | Bottom sheet upload voor corsofoto's: stop-selectie, preview, upload (266 regels). | `corso/page.tsx` |
| `components/corso/CorsoRouteMap.tsx` | Gedetailleerde kaart van de corsoroute met stoptijden en bezoekersinformatie (**336 regels**). | `corso/page.tsx` |

### Admin

| Component | Verantwoordelijkheid | Gebruikt in |
|-----------|---------------------|-------------|
| `app/admin/page.tsx` | Monolitisch admin-paneel: locaties CRUD, routes CRUD, fotomodernisering, bloom-statusbeheer, analytics. Wachtwoord-beschermd. **1419 regels** — zie hotspots. | `/admin` |
| `app/admin/corso-fotos/page.tsx` | Aparte pagina voor corsofoto-moderatie: goedkeuren/afwijzen per stop (190 regels). | `/admin/corso-fotos` |

---

## 3. Data Flow

### Primaire databronnen

```
Open-Meteo API  ──► useWeather hook          ──► WeatherCard, WeatherForecast
GPS/Browser     ──► useUserLocation hook     ──► Home feed, MapView, weather
Supabase DB     ──► supabase client          ──► Alle pagina's (locations, routes)
Supabase RT     ──► useLiveBloomSync         ──► Real-time bloom updates
Supabase RT     ──► useCorsoPhotos           ──► Live corsofeed
OSRM API        ──► lib/navigation/osrm      ──► Afslagen in de navigatie
Unsplash API    ──► app/api/photos           ──► Stockfoto-fallbacks
```

### Supabase data flow

```
Supabase (PostgreSQL + Storage + Realtime)
    │
    ├── supabase.ts (lazy singleton client, browser-side)
    │       │
    │       ├── page.tsx / Client components
    │       │   └── .from("locations").select(...)
    │       │   └── .from("routes").select(...)
    │       │   └── .from("saved_items").insert/delete(...)
    │       │   └── .from("shared_routes").insert/select(...)
    │       │
    │       └── hooks/
    │           ├── useWeather.ts (Open-Meteo, geen Supabase)
    │           ├── useLiveBloomSync.ts (Supabase Realtime channel)
    │           ├── useCorsoPhotos.ts (Supabase Realtime)
    │           └── useCorsoUpload.ts (Supabase Storage upload)
    │
    └── supabase-admin.ts (createAdminClient: service role, server-only)
            └── app/admin/*-actions.ts, app/api/* (server actions en route handlers)
```

### Locatie-data flow (voorbeeld: Home feed)

```
1. useUserLocation() → GPS coördinaten (of fallback Lisse)
2. supabase.from("locations").select(*)
     .eq("is_active", true)
     .order("bloom_status") → alle actieve locaties
3. Filtering client-side op:
   - onboarding voorkeur (opgeslagen in localStorage)
   - categorie
   - bloemstatus
4. Renderen als <LocationCard> of <SwipeCard>
5. Klik → router.push(`/${locale}/location/${slug}`)
```

### Opgeslagen items (per account)

```
ensureUser()  (lib/auth.ts)     ← bestaande sessie, anders signInAnonymously()
    │                              + eenmalig claim_legacy_session (oude session_id-items)
    ▼
supabase.from("saved_items")
    .insert({ item_type, item_id })   ← user_id = auth.uid() (default + RLS)
    │
    ▼
saved/page.tsx haalt op via .eq("user_id", userId)

Inloggen (lib/account.ts) → /api/account/merge → merge_anonymous_user:
items van het anonieme account verhuizen naar het echte account.
```

### Weer data flow

```
useUserLocation() → coördinaten
    │
    ▼
useWeather(lat, lng)
    ├── Checkt localStorage cache (30 min TTL, key = tulipday_weather_{lat}_{lng})
    ├── GET Open-Meteo API (gratis, geen key)
    │   └── buildApiUrl(lat, lng) → Amsterdam timezone
    ├── parseOpenMeteo() → current + 7-day forecast
    └── calcCyclingScore() + calcWalkingScore() → scores 0-100
```

### Bloom crowdsourcing flow

```
Gebruiker bezoekt locatie
    │
    ▼
BloomStatusPrompt vraagt naar bloemstatus
    │
    ▼
Upload foto via PhotoUploadSheet
    ├── Browser compress (browser-image-compression)
    ├── Optional: react-image-crop
    └── Supabase Storage "location-photos" bucket
            │
            ▼
    location_photos tabel (status: "pending")
            │
            ▼
    Admin goedkeuring (admin/page.tsx)
            │
            ▼
    6+ bloom_confirmed foto's → auto-update locations.bloom_status = "peak"
            │
            ▼
    useLiveBloomSync() → Supabase Realtime → alle clients bijgewerkt
```

### Custom routes flow (nieuw)

```
lib/customRoutes.ts (localStorage)
    ├── getCustomRoutes() → CustomRoute[]
    ├── saveCustomRoute(data) → CustomRoute
    ├── updateCustomRoute(id, patch) → void
    └── deleteCustomRoute(id) → void
            │
            ▼ (bij delen)
    lib/sharedRoutes.ts
        └── shareCustomRoute(route) → share_id (Supabase insert)
                │
                ▼
        app/[locale]/route/custom/[shareId]/
```

---

## 4. Externe dependencies

### Runtime dependencies

| Package | Versie | Doel |
|---------|--------|------|
| `next` | 14.2.35 | App Router, server components, server actions |
| `react` / `react-dom` | ^18 | UI framework |
| `next-intl` | ^4.8.3 | i18n routing + vertalingen (6 talen) |
| `@supabase/supabase-js` | ^2.100.0 | Database, Storage, Realtime, Auth |
| `maplibre-gl` | ^5.21.1 | Open-source kaarten (OSM-based, geen Google) |
| `framer-motion` | ^12.38.0 | Animaties (swipe, spring, fade) |
| `stripe` + `@stripe/stripe-js` | ^22 / ^9 | Betaalsysteem voor premium |
| `lucide-react` | ^1.6.0 | Iconen (tree-shakeable) |
| `react-image-crop` | ^11.0.10 | Client-side foto bijsnijden |
| `browser-image-compression` | ^2.0.2 | Client-side comprimeren voor upload |
| `web-push` | ^3.6.7 | Web Push notificaties (server-side) |
| `@capacitor/core` + plugins | ^8.3.0 | iOS/Android hybrid app build |
| `tailwindcss` | ^3 | Utility-first CSS |

### Externe APIs (geen package)

| API | Doel |
|-----|------|
| Open-Meteo | Gratis weerdata, geen API key nodig |
| Overpass API | OpenStreetMap queries voor routes |
| OSRM | Wegnavigatie en afslagen — gebruikt door `lib/navigation/osrm.ts` |
| Unsplash | Stockfoto's als fallback — gebruikt door `lib/unsplash.ts` |

### Dev / test dependencies

| Package | Versie | Doel |
|---------|--------|------|
| `vitest` | ^4.1.5 | Test runner |
| `@testing-library/react` | ^16.3.2 | `renderHook` voor hook-tests |
| `@vitejs/plugin-react` | ^6.0.1 | JSX-transform in Vitest |
| `jsdom` | ^29.1.1 | DOM-simulatie voor localStorage/navigator |

---

## 5. Technische schuld & inconsistenties

### Dubbele navigatiecomponents — opgelost
`components/ui/BottomNav.tsx` is verwijderd (werd nog door `MapView` gebruikt, bovenop de gedeelde balk). Alleen `components/BottomNavigation.tsx` bestaat nog, geladen in `app/[locale]/layout.tsx`.

### Corso componenten — opgelost
`useCorsoPhotos.ts` (lezen, Supabase Realtime) en `useCorsoUpload.ts` (schrijven, Storage) hebben bewust gescheiden verantwoordelijkheden. `CorsoPhotoFeed.tsx` was dode code (geen importers) en is verwijderd.

### Locatie-ophaling gedupliceerd in kaart
`MapView.tsx` en `RouteDetailClient.tsx` bevatten allebei eigen Supabase-queries voor locaties met bounding-box logica. Er is geen gedeelde hook of utility voor dit patroon.

### Admin zonder authenticatie — opgelost
Inloggen op `/admin` gaat met een e-maillink (Supabase Auth). `/admin/auth/callback` geeft het access token aan de server action `adminLoginWithToken`; `lib/adminAuth.ts` controleert het bij Supabase en kijkt of het adres in de tabel `admins` staat (migratie `20261205000010`, geen policies). Daarna een getekende httpOnly-cookie (`SameSite=Strict`, 12 uur, sleutel afgeleid van de service role key) die elke server action en `/api/push/send` met `requireAdmin`/`hasAdminSession` controleren. `ADMIN_PASSWORD` wordt niet meer gebruikt.

### tulipFields.ts als in-memory database — opgelost
De hardcoded bloemenvelden en `lib/routeGenerator.ts` zijn verwijderd; Discover, kaart en planner lezen alleen nog de `locations`-tabel. De enige overgebleven functie (afstand) staat nu in `lib/geo.ts` (`distanceKm`, `distanceM`), samen met de losse kopieën uit `useHomeData`, `MapView` en `routeOptimizer`.

### Gemengde client/server-grens in admin
`app/admin/page.tsx` is een client component (`"use client"`) van 1419 regels die rechtstreeks server actions aanroept. Elke wijziging aan admin-functionaliteit vereist navigeren door dit monoliet.

### i18n voor admin ontbreekt
Het admin-paneel is volledig in hard-coded Nederlands zonder gebruik van het i18n-systeem. Niet kritiek (alleen intern), maar inconsistent met de rest van de app.

### Twee Supabase admin clients — opgelost
Alleen nog `createAdminClient()` uit `lib/supabase-admin.ts`. Die gooit een fout als `SUPABASE_SERVICE_ROLE_KEY` ontbreekt; de oude `getAdminClient()` viel dan stilzwijgend terug op de anon key en is verwijderd.

### Geen error boundaries per pagina — opgelost
`components/ui/ErrorScreen.tsx` (vertaald, "Opnieuw proberen" en "Terug naar home") wordt gebruikt door `app/[locale]/error.tsx` (navigatiebalk blijft staan), `app/partner/error.tsx` en `app/global-error.tsx` (laatste vangnet, ook voor admin).

### Sessie-gebaseerde opgeslagen items zonder privacy — opgelost
`saved_items` hangen aan `user_id` (migratie `20261006000000`, RLS op eigen rijen). Iedereen krijgt zo nodig een anoniem account; oude `session_id`-items worden eenmalig geclaimd. Bij inloggen verhuizen de items via `/api/account/merge` naar het echte account, dus ze komen terug op een ander toestel. Alleen wie nooit inlogt en zijn browserdata wist, verliest ze nog.

### geometry_points als JSON-array in plaats van PostGIS
Route-geometrie is opgeslagen als een JSON-array van `[lat, lng]` pairs in een gewone `jsonb` kolom. PostGIS zou spatial queries en afstandsberekeningen mogelijk maken zonder client-side verwerking.

### MapTiler-key als fallback in code — opgelost
De key staat niet meer in de code; `lib/mapStyle.ts` leest alleen `NEXT_PUBLIC_MAPTILER_KEY`. Zonder key valt de navigatiekaart terug op OpenFreeMap en is de satellietknop verborgen. Alleen de navigatiekaart en startpuntkiezer gebruiken MapTiler.

### home/page.tsx gegroeid naar 587 regels
De homepagina is bijna verdubbeld ten opzichte van de oorspronkelijke ~300 regels. Combineert: locatie-ophaling, route-ophaling, weer-integratie, onboarding-check, corso-banner logica, en filtering/sortering. Groeit richting een tweede monoliet.

---

## 6. Complexiteitshotspots

### `components/map/MapView.tsx` — 944 regels
Het grootste component in de codebase. Bevat de volledige kaartlogica: marker-rendering voor alle categorieën, clustering, filterpaneel, categorie-selectie, en locatie-ophaling uit Supabase. MapLibre's imperatieve API in combinatie met React state maakt dit inherent complex en moeilijk te testen.

**Suggestie**: Splitsen in `MapMarkerLayer.tsx` (markers + clustering), `MapFilterPanel.tsx` (filterpaneel), en een `useMapLocations` hook (data-fetching).

### `app/admin/page.tsx` — 1419 regels
Monolitisch admin-paneel. Bevat in één client component: wachtwoordverificatie, locaties CRUD, routes CRUD, fotomodernisering-workflow, bloom-status bulk-updates, en analyticsoverzicht. Iets kleiner geworden dan bij initiële inventarisatie (was 1482), maar nog steeds het zwaarste bestand na `MapView.tsx`.

**Suggestie**: Splitsen in `AdminLocations.tsx`, `AdminRoutes.tsx`, `AdminPhotoModeration.tsx`, `AdminBloom.tsx`.

### `app/[locale]/routes/[slug]/RouteDetailClient.tsx` — 642 regels
Gegroeid van ~560 naar 642 regels door toevoeging van de "Bezienswaardigheden onderweg"-sectie (Supabase-query + klikbare kaarten voor nabije locaties). Bevat een ingebedde `RouteInteractiveMap`-component, de parent `RouteDetailClient`, de locatie-sheet, en alle data-fetching.

**Suggestie**: `RouteInteractiveMap` verplaatsen naar `components/map/RouteInteractiveMap.tsx`.

### `app/[locale]/home/page.tsx` — 587 regels
Bijna verdubbeld ten opzichte van de oorspronkelijk gedocumenteerde ~300 regels. Combineert locatie-ophaling, route-ophaling, weer-integratie, onboarding-check, corso-banner logica en filtering/sortering. Bevat meerdere `useEffect`-chains en lokale state. Groeit richting een tweede admin-monoliet.

**Suggestie**: Locatie-fetching naar een `useHomeLocations` hook; corso-logica naar een aparte `HomeCorsoSection`-component.

### `components/ui/PhotoUploadSheet.tsx` — 451 regels
Bottom sheet die de volledige foto-upload flow bevat: bron-selectie (camera/galerij), bijsnijden via `react-image-crop`, comprimeren via `browser-image-compression`, en Supabase Storage upload. Meerdere asynchrone stappen met foutafhandeling in één component.

**Suggestie**: Upload-logica extraheren naar een `usePhotoUpload` hook.

### `lib/weather.ts` — 304 regels
Bevat WMO-weercode mapping, score-berekeningen (cycling + walking), caps per weercode, API-response parsing, en dag-naam-formattering. Goed gestructureerd maar zou baat hebben bij splitsen in `weather-scoring.ts` en `weather-api.ts`.

### `components/corso/CorsoRouteMap.tsx` — 336 regels
Nieuwe complexiteitshotspot: kaartcomponent specifiek voor de corsoroute met stoptijden, bezoekersinformatie, en routeweergave. Bereikt al het niveau waarop splitsen overwogen moet worden.

---

*Bijgewerkt op 2026-05-05. Vorige versie: 2026-05-04.*
