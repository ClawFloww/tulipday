# Bloemenscanner — ontwerp

Datum: 2026-12-06 · Status: concept, wacht op akkoord

## Waarom

Een leuke extra voor de toeristische gebruiker. Wie bij een veld of in een tuin staat, maakt een foto en krijgt de naam van de bloem, een paar verrassende weetjes en waar die bloem nu in bloei staat. Geen verdienmodel, geen botanische naslag.

## Doelen

- Foto maken of kiezen → binnen ±5 s soortnaam + 2–3 weetjes.
- Bollenbloemen (de kern van de Bollenstreek) krijgen **eigen, gecontroleerde weetjes**.
- Andere bloemen krijgen toch een leuk antwoord: naam + weetjes door de AI geschreven.
- Bij een bollenbloem in het seizoen: "Nu in bloei" met velden uit `locations`, `BloomBadge` en "Navigeer hierheen".
- Werkt in 6 talen, web + iOS + Android.

## Niet-doelen

- Geen cultivarherkenning ("Tulipa 'Queen of Night'"); hoogstens de soort.
- Geen foto's bewaren, geen scangeschiedenis, geen delen.
- Geen ziekte-/verzorgingsadvies, geen giftigheidsadvies.
- Geen premiumfunctie.

## Anti-doelen (mislukt, ook als het technisch werkt)

- Stellige maar foute namen. Bij twijfel zegt de app "Lijkt op …".
- Verzonnen "feiten" bij bollenbloemen — daar komt de tekst nooit van de AI.
- Onverwachte kosten of misbruik van de API-sleutel.
- Een foto die ergens blijft staan.

## Aanpakken

| | Aanpak | Afweging |
|---|---|---|
| **Gekozen** | Claude-vision via eigen API-route `/api/flower-scan` | Eén dienst, herkenning + tekst in één aanroep, geen nieuwe dependency (kale `fetch`). Herkenning van gangbare soorten goed genoeg voor een extraatje. |
| | Pl@ntNet/Plant.id voor de soort + Claude voor tekst | Iets betere soortherkenning, maar twee diensten, twee sleutels, twee verwerkers in de privacyverklaring. Te zwaar voor een extraatje. |
| | Eigen model op het toestel | Weken werk, levert geen tekst. Afgevallen. |

Bron van de weetjes: gekozen voor **allebei** — bollenbloemen uit eigen vertaalbestanden, overige bloemen door de AI (keuze gebruiker).

## Beslissingen

### Gebruiker (in gesprek)
- Doel: leuke extra voor toeristen.
- Weetjes: eigen tekst voor bollenbloemen, AI-tekst voor overige bloemen.

### Claude (voorstel, door gebruiker niet tegengesproken)
- **Gratis**, met een **limiet van 10 scans per gebruiker per dag** (ook anonieme app-accounts, via `ensureUser`).
- **Het hele jaar** beschikbaar; "Nu in bloei" alleen als er velden met een bloeistatus zijn.
- **Foto wordt niet opgeslagen**: alleen doorgestuurd naar Anthropic en weggegooid.
- **Eerlijk bij twijfel**: betrouwbaarheid low/medium/high; bij low "Lijkt op …".

## Ontwerp

### Gebruikersflow
1. Ingang: camera-`IconButton` (lucide `ScanSearch`, `aria-label`) in de kop van de Velden-pagina en rechtsboven op de Kaart. *(Claude's keuze — plek mag de bouwer bijstellen.)*
2. `FlowerScanSheet` (op `BottomSheet`): kiezen tussen camera (`capture="environment"`) en galerij, zoals `PhotoUploadSheet`. Geen bijsnijstap — dat vertraagt en heeft weinig nut.
3. Laden: de foto als achtergrond met `Skeleton`-regels eronder (geen spinner).
4. Resultaat:
   ```
   [foto]
   Hyacint · Hyacinthus orientalis
   ● Zeker
   Wist je dat…
   • …  • …  • …
   Nu in bloei in de buurt
   Veld X        [Piek]   [Navigeer hierheen]
   (max. 3)
   [Nog een scan]
   ```
   Bij AI-weetjes een kleine `text-caption`: "Weetjes automatisch geschreven".
5. Andere uitkomsten (allemaal via `EmptyState` of `toast`):
   - geen bloem op de foto → "Geen bloem gevonden. Probeer dichterbij."
   - daglimiet bereikt (429) → "Je hebt vandaag al 10 bloemen gescand. Morgen weer!"
   - offline / fout → `EmptyState` met "Opnieuw proberen".

### Client
- Verkleinen met `browser-image-compression` (al aanwezig) tot max. 1024 px, JPEG, ≤ ~400 kB; HEIC wordt zo ook JPEG.
- `POST apiUrl("/api/flower-scan")` met `Authorization: Bearer <token>` (patroon van `lib/account.ts`), body `{ image: <base64>, locale }`.
- Logica in `lib/flowerScan.ts` (aanroep + validatie van het antwoord); UI in `components/scan/FlowerScanSheet.tsx`.
- Haptiek `success` bij een resultaat.
- Event `flower_scan` via `lib/analytics.ts` met alleen `{ result: "bulb" | "other" | "none", key, confidence }`.

### API-route `app/api/flower-scan/route.ts`
1. Gebruiker uit token (`getUserFromToken`); zonder gebruiker 401.
2. Limiet: `insert` in `flower_scans` en tellen via een Supabase-functie `log_flower_scan()` (patroon `report_bloom`); > 10 in de laatste 24 uur → 429.
3. Afbeelding controleren (type JPEG/WebP, ≤ 1,5 MB na base64).
4. Anthropic Messages API via `fetch`, model `claude-haiku-5-5` (goedkoop, snel, vision). Sleutel `ANTHROPIC_API_KEY` alleen op de server (Vercel env + `.env.local`). Prompt vraagt strikt JSON:
   ```ts
   {
     isFlower: boolean,
     bulbKey: BulbKey | null,       // alleen uit de vaste lijst
     commonName: string,            // in de gevraagde taal
     scientificName: string | null,
     confidence: "low" | "medium" | "high",
     facts: string[]                // 2–3, alleen als bulbKey null is
   }
   ```
5. Antwoord valideren (handmatige check, geen nieuwe library); onbekende `bulbKey` → behandelen als overige bloem. Bij een `bulbKey` worden `facts` weggegooid.
6. Foto niet loggen, niet opslaan.

Kostenindicatie: één aanroep met een klein beeld kost enkele tienden van een cent tot ~1 cent; bij 10 per gebruiker per dag beheersbaar.

### Bollenbloemen (vaste lijst `BulbKey`)
`tulip, hyacinth, daffodil, crocus, muscari, iris, fritillaria, allium, lily, dahlia, anemone` (11).

Per soort in `messages/*.json` onder `scan.bulb.<key>`: `name`, `latin`, `facts` (3 weetjes). NL eerst, door de eigenaar na te lezen; daarna de 5 andere talen. De namen sluiten aan op `flower.<key>` (nieuwe keys `muscari`, `fritillaria`, `allium`, `anemone` erbij).

### "Nu in bloei"
- Supabase: `locations` met `is_active = true`, `category = 'flower_field'`, `bloom_status is not null`, `flower_type` die via `FLOWER_KEY` (`lib/routeLabels.ts`) op de `bulbKey` uitkomt. `FLOWER_KEY` uitbreiden met de nieuwe soorten en een kleine export `flowerKeysOf(value)` toevoegen.
- Sortering: afstand als er een locatie bekend is (zonder nieuwe toestemmingsvraag; alleen als die al gegeven is), anders `BLOOM_RANK`. Max. 3.
- Geen resultaten → het blok verdwijnt.

### Database
Migratie `20261206000009_flower_scans.sql`:
- tabel `flower_scans (id, user_id, created_at)`, RLS aan, geen leesrechten voor clients;
- functie `log_flower_scan()` (security definer): telt de laatste 24 uur, gooit een fout bij ≥ 10, logt anders;
- pg_cron: rijen ouder dan 2 dagen dagelijks wissen.

### Privacy (verplicht volgens CLAUDE.md)
- `app/privacy/page.tsx`: foto's van de scanner gaan naar Anthropic (VS) voor herkenning en worden niet bewaard; Anthropic als verwerker.
- `settings.privacy_*` in 6 talen bijwerken.
- `ios/App/App/PrivacyInfo.xcprivacy`: datatype "Photos or Videos", niet gekoppeld, doel App Functionality.
- App Store Connect-privacylabel en Play Data Safety: door de eigenaar zelf bij te werken (checklist in de PR-beschrijving).
- `NSCameraUsageDescription` bestaat al; tekst controleren of die de scanner dekt.

### Tests
- `__tests__/flowerScan.test.ts`: validatie van het API-antwoord (geldige JSON, onbekende `bulbKey`, ontbrekende velden, `facts` weg bij bollenbloem) en `flowerKeysOf`.
- Handmatig op ~390 px, licht en donker, web + iOS-simulator.

## Aan de bouwer
- Exacte prompttekst en voorbeeldfoto's om tegen te testen.
- Precieze plek en vorm van de ingangsknoppen.
- Of de limiet ook voor het web zonder account geldt (anoniem account aanmaken zoals elders).

## Open voor de eigenaar
- `ANTHROPIC_API_KEY` aanmaken en in Vercel + `.env.local` zetten.
- De Nederlandse weetjes nalezen.
- Privacylabels in App Store Connect en Play Console bijwerken.
