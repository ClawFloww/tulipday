# Bloemenverzameling, bloei melden en deelkaart — ontwerp

Datum: 2026-12-07 · Bouwt voort op de bloemenscanner (`2026-12-06-bloemenscanner-design.md`).

## Waarom
De scanner is een leuke losse functie. Deze uitbreiding geeft toeristen een reden om
vaker te scannen en meer velden te bezoeken (verzameling), laat scans de bloeidata van
de app verbeteren (melden) en maakt van een scan iets om te delen (deelkaart, gratis reclame).

## Doelen
1. **Mijn bloemen**: verzameling van de 11 bollenbloemen (`BULB_KEYS`) plus een lijst
   "Andere vondsten". Bewaard in het account, zodat hij een nieuwe telefoon en de website overleeft.
2. **Bloei melden vanuit de scan** wanneer je bij een bloemenveld staat.
3. **Deelkaart**: een staand plaatje (1080 × 1350) van je vondst, te delen via het deelmenu.

## Niet-doelen / anti-doelen
- Geen foto's op de server. Foto's blijven op het toestel (anti-doel: privacy verslechteren).
- Geen exacte locatie op de server; hooguit het id van het dichtstbijzijnde veld.
- Geen ranglijsten of vergelijken met anderen.
- Geen nieuwe npm-dependencies (bij falen van delen in iOS: eerst overleggen over `@capacitor/share`).
- Geen tulpenrassen herkennen.

## Gekozen aanpak (eigenaar: "in het account")
Verzameling in Supabase, net als `saved_items`; alternatief "alleen op toestel" is afgewezen
omdat de verzameling dan verdwijnt bij herinstallatie.

### Data
Tabel `flower_finds`:
`id uuid pk`, `user_id uuid → auth.users on delete cascade`, `bulb_key text null`
(een van `BULB_KEYS`, null = andere bloem), `common_name text` (naam in de taal van de scan,
max 80 tekens), `location_id uuid null → locations on delete set null`, `found_at timestamptz default now()`.
RLS: select/insert/delete alleen eigen rijen. CHECK op `bulb_key` (lijst van 11).
`merge_anonymous_user` verhuist ook `flower_finds`. Account verwijderen: cascade.

Elke geslaagde scan van een bloem geeft één rij (ook herhalingen); de weergave groepeert.
De client schrijft zelf (RLS), zoals `saved_items`: vals spelen raakt alleen je eigen verzameling.

### Foto op het toestel
Per bollenbloem één miniatuur (240 px JPEG, data-URL) in `localStorage` onder
`tulipday_find_photos` (`{ [bulbKey]: dataUrl }`), de eerste vondst blijft staan.
Max. 11 × ~20 kB. Geen foto = lucide-icoon in de kaart. Andere vondsten krijgen geen foto.

### Weergave
- Profiel (settings-pagina): rij "Mijn bloemen · 6/11" onder Saved → nieuwe pagina
  `app/[locale]/collection/page.tsx`.
- Pagina: raster van 11 kaarten (gevonden: foto of icoon, naam, datum; niet gevonden: gedimd,
  met "Nu in bloei bij …" als `fetchBloomingFields` iets geeft), daaronder "Andere vondsten"
  (unieke namen, nieuwste eerst). Leeg: `EmptyState` met knop naar de scanner.
- Scanresultaat: regel "Toegevoegd aan je verzameling · 6/11"; bij een nieuwe soort
  extra nadruk. Mijlpalen 1, 5 en 11 soorten: `toast.success` + `haptics.success`.

### Bloei melden
Voorwaarden om de vraag te tonen: `isBloomSeason()`, `bulbKey` niet null, positie bekend en
een actief `flower_field` binnen 200 m (`distanceM`). Vier keuzes (`BLOOM_STATUSES`) →
`reportBloom(locationId, status)`; resultaten `ok/too_often/off_season/error` als toast.
Geen positie (nog geen toestemming): knop "Sta je bij een veld?" die de positie opvraagt.
Het id van dat veld gaat ook mee in de `flower_finds`-rij.

### Deelkaart
Canvas 1080 × 1350 in de browser: eigen foto (cover), donkere verloop onderaan, naam
(Plus Jakarta Sans), Latijnse naam, plaats (veldnaam als bekend) en datum, logo `/logo.png`
en "TulipDay". Delen via `navigator.share({ files })` als `navigator.canShare` dat toelaat,
anders downloaden. Alleen vanuit het scanresultaat (daar is de volle foto).
Canvas-tekst komt uit `t()`; kleuren in de canvas-tekening zijn hex (canvas leest geen
CSS-variabelen, zelfde uitzondering als MapLibre).

## Privacy
Nieuw opgeslagen: per vondst soort, naam, datum, eventueel veld-id, gekoppeld aan het account.
Bijwerken: `app/privacy/page.tsx` (NL + EN), `settings.privacy_*` (6 talen),
`PrivacyInfo.xcprivacy` (Other User Content, linked, App Functionality), en door de eigenaar
de labels in App Store Connect en Play Data Safety.

## Aan de bouwer
Indeling van kaarten en pagina binnen het design system; exacte teksten (6 talen);
de afstand 200 m en mijlpalen 1/5/11 staan vast.
