# Planner: "Houd rekening met" en pauzevoorstel voor kinderen — ontwerp

Datum: 2026-12-08 · Status: ontwerp, nog niet gebouwd · Bouwt voort op de planner (`lib/planner/`).

## Waarom
De planner kent vier groepen (solo, stel, familie, vrienden), maar een groep verandert nu
alleen de weging (`groupScore`). Wat een dag echt anders maakt, zijn beperkingen: kinderen,
een buggy of rolstoel, een hond, een budget. De gebruikers zijn vooral toeristen van buiten.
Die kennen de streek niet en komen vaak één dag, dus praktische stops (een plek waar
kinderen even kunnen rennen) zijn voor hen kern en geen extraatje.

## Doelen
1. **Chips onder stap 1** ("Houd rekening met"): Kinderen · Buggy / rolstoel · Hond mee · Alleen gratis.
   Geen extra stap; de flow blijft 5 stappen en < 30 seconden.
2. **Filters in de planner** die deze chips echt laten meetellen.
3. **Pauzevoorstel op de resultatenpagina** bij "Kinderen": halverwege de route een kaartje
   "Tijd voor de kids?" met een keuze tussen *even rennen* en *een belevenis*, of "Nee, dank je".
   De gebruiker kiest; niets wordt automatisch toegevoegd.
4. Het patroon "voorstel langs de route" zo bouwen dat het later ook voor andere groepen
   werkt (afsluiter bij zonsondergang voor stellen, fietsverhuur voor vrienden), zonder dat nu al te bouwen.

## Niet-doelen
- Geen nieuwe stap in de vragenflow, geen stap vervangen.
- Geen labels per doelgroep (`romantisch`, `groep`): dat zijn meningen en niet te onderhouden.
  Labels beschrijven feiten (speeltuin, hond niet toegestaan); de planner koppelt ze aan groepen.
- Geen live locatie delen, kosten splitsen, groepsverhuur, B&B's (eigen producten, aparte afweging).
- Geen OSM-import van alle speeltuinen: een kleine eigen selectie (zie Data).
- Geen nieuwe npm-dependencies.

## Wat de data nu zegt (277 actieve locaties, opgevraagd 2026-12-08)
| Label | Aantal | Opmerking |
|---|---|---|
| `kids` | 15 | 6 attracties, 6 horeca, 3 velden (pluktuinen/showtuin). Al scherp: velden krijgen het niet standaard. |
| `dogs` | 2 | Beide horeca. Te weinig om op te filteren. |
| `free` | 208 | 195 velden (vanaf de weg), 9 fotoplekken, 3 attracties. Bruikbaar. |
| buggy/rolstoel | 0 | Bestaat nog niet. |

Correctie op de eerdere aanname "elk bloemenveld is kids": in de data is dat niet zo.
Alleen `buildReasons` (`lib/planner/scoring.ts:171`) toont bij een familie de reden
"kindvriendelijk" ook voor elk veld. Dat blijft zo; het pauzevoorstel kijkt naar het label.

## Ontwerp

### 1. Profiel
`PlannerProfile` krijgt `needs: Need[]`, met `type Need = "kids" | "accessible" | "dog" | "free"`.
Een opgeslagen profiel zonder `needs` (localStorage van vóór deze wijziging) geldt als `[]`.

### 2. Stap 1 — chips
Onder de vier groepskaarten een kop "Houd rekening met" en vier `Chip`s (selecteerbaar, meerdere mogelijk),
lucide-iconen: `Baby`, `Accessibility`, `Dog`, `Euro` (of `BadgeEuro`).
- Kies je **Familie**, dan gaat "Kinderen" aan, zolang de gebruiker de chips nog niet zelf heeft aangeraakt.
  Een andere groep zet niets aan of uit.
- Het eerder opgeslagen profiel vult de chips weer in (zoals nu de groep).
- Op ~390 px moeten de vier chips in maximaal twee regels passen, zonder dat de knop "Volgende" van het scherm valt.

### 3. Filters in de planner
Nieuwe pure functie `meetsNeeds(loc, needs)` in `lib/planner/scoring.ts`, toegepast naast `isCandidate`.

| Need | Regel |
|---|---|
| `free` | Hard: alleen locaties met `free`. Horeca blijft toegestaan (je betaalt wat je eet, geen entree). |
| `dog` | Hard, maar op **uitzonderingen**: weg vallen locaties met het nieuwe label `no_dogs`. Velden vanaf de weg mogen altijd. Reden: plekken waar honden *niet* mogen zijn er weinig en zijn bekend (Keukenhof, musea, pluktuinen); alle plekken waar het *wel* mag labelen is ondoenlijk. |
| `accessible` | Hard: velden alleen als `roadside_only` (zien vanaf de weg); overige locaties alleen met het nieuwe label `step_free`. Positief labelen, omdat een rolstoelgebruiker op het label moet kunnen vertrouwen. |
| `kids` | Geen filter; zet het pauzevoorstel aan (punt 4). |

**Te weinig over?** Blijven er na de filters minder stops over dan `MIN_STOPS`, dan komt er een nieuwe
melding `notice_needs_few` ("Met deze wensen vonden we maar 2 stops") met de knop "Zoek zonder deze wensen".
Geen halve route zonder uitleg.

### 4. Pauzevoorstel "Tijd voor de kids?"
Alleen bij `needs` met `kids` en een route langer dan ±90 minuten.

- **Waar:** na de eerste stop waarbij de verstreken tijd ≥ 60 minuten is (meestal stop 2 of 3).
  Geen voorstel als de stop direct ervoor of erna zelf al een kinderplek (`kids`) is.
- **Kandidaten:** locaties met `kids` die nog niet in de route zitten en geen `iconic` zijn
  (Keukenhof en de Bloemencorso zijn een bestemming of evenement, geen pauze), binnen een omweg van
  ≤ 10 minuten (reistijd heen + verder ten opzichte van rechtstreeks), volgens de bestaande `travelMinutes`.
- **Twee soorten**, elk de best scorende binnen de omweg:
  - *Even rennen*: label `playground` (nieuw) — speeltuin, speelbos.
  - *Belevenis*: overige `kids` — kinderboerderij, pluktuin, doolhof, pannenkoekenhuis met speelhoek.
  Is er van een soort niets binnen de omweg, dan toont het kaartje alleen de andere. Is er niets, dan geen kaartje.
- **Kaartje** in de tijdlijn tussen twee stops: naam, soort, "+12 min", en knoppen
  [Even rennen] [Belevenis] [Nee, dank je]. Met `Button`/`Chip`, haptiek `tap`.
- **Toevoegen:** de stop wordt op die plek ingevoegd (bezoektijd 20 min, × tempo), de tijden
  schuiven op. Overschrijdt de dag daardoor het tijdsbudget, dan laten we de stop staan en tonen
  we de nieuwe eindtijd ("Je dag eindigt nu om 16:40"). De gebruiker koos er zelf voor.
  (Besloten door de eigenaar, 2026-12-08.)
- **Normale route:** locaties met `playground` doen niet mee als gewone stop (anders krijgt een
  stel een speeltuin). Ze bestaan alleen voor het pauzevoorstel.
- Pure functie `suggestPause(plan, scored, profile)` in `lib/planner/`, getest in `__tests__/`.

## Data (werk voor de eigenaar)
Nieuwe labels via een migratie (CHECK-regel én `LocationTag` bijwerken): `playground`, `no_dogs`, `step_free`.

1. **Speeltuinen:** 10 à 20 nieuwe locaties (categorie `attraction`, labels `kids`, `playground`, meestal `free`),
   verspreid over de zeven dorpen, bij voorkeur met iets extra's (speelbos, horeca ernaast voor de ouders).
   Eigen selectie; nemen we coördinaten over uit OpenStreetMap, dan `© OpenStreetMap contributors` vermelden.
2. **`kids` nalopen:** de 15 bestaande plekken checken; ontbrekende kinderboerderijen, doolhoven en pluktuinen toevoegen.
3. **`no_dogs`:** de plekken waar honden niet mogen (Keukenhof, musea, pluktuinen, …).
4. **`step_free`:** attracties en horeca die zonder drempels/trappen bereikbaar zijn.

Alle vier de chips zijn meteen zichtbaar (besloten door de eigenaar, 2026-12-08). Gevolg tot 3 en 4 klaar zijn:
- **Hond:** zonder `no_dogs`-labels valt er niets weg, en zou de Keukenhof gewoon in de route komen. Daarom zet de
  migratie van fase 1 `no_dogs` al op de plekken die we zeker weten: Keukenhof, de musea en de pluktuinen.
- **Buggy/rolstoel:** zonder `step_free` blijven alleen velden vanaf de weg over. De route wordt dan mager en de
  melding `notice_needs_few` verschijnt vaker. Dat is geaccepteerd; de route wordt beter naarmate `step_free` wordt ingevuld.

## Teksten (6 talen)
Nieuwe sleutels in `messages/*.json`, o.a. `planner.needs_title`, `planner.need.kids|accessible|dog|free`,
`plan_results.pause_title`, `plan_results.pause_play`, `plan_results.pause_experience`,
`plan_results.pause_skip`, `plan_results.pause_extra_min`, `plan_results.day_ends_at`,
`plan_results.notice_needs_few`, `plan_results.search_without_needs`. Geen emoji.

## Privacy
Het profiel (inclusief `needs`) blijft in `localStorage`; er gaat niets nieuws naar de server.
Willen we meten hoe vaak de chips worden gebruikt, dan eerst nagaan wat `lib/analytics.ts` verstuurt;
verstuurt het iets, dan privacypagina, `settings.privacy_*`, `PrivacyInfo.xcprivacy` en het App Store-label bijwerken.

## Bouwvolgorde
1. Migratie labels + type (met `no_dogs` op de bekende plekken), profiel `needs`, alle vier de chips in stap 1, `meetsNeeds`, melding bij te weinig stops.
2. `suggestPause` + kaartje op de resultatenpagina (werkt met de 15 `kids`-plekken; wordt beter met de speeltuinen).
3. Data: speeltuinen, `no_dogs` aanvullen, `step_free` invullen.

## Testen
- Vitest: `meetsNeeds` per need; `suggestPause` (plaats na ≥ 60 min, omweg ≤ 10 min, twee soorten,
  geen kaartje als er niets is, speeltuin nooit als gewone stop); oud profiel zonder `needs`.
- Handmatig op ~390 px, licht en donker: chips in stap 1, kaartje toevoegen/overslaan, eindtijd.
- Acceptatie planner blijft gelden; de enige bewuste uitzondering op het tijdsbudget is een pauze die de gebruiker zelf toevoegt.

## Open vragen voor de eigenaar
- ~~Mag een toegevoegde pauze de dag langer maken dan het budget?~~ Besloten: ja, met de nieuwe eindtijd.

- ~~Hond en Buggy/rolstoel verbergen tot de data er is?~~ Besloten: meteen tonen.

- ~~Speeltuinen zelf uitzoeken of eerst een OSM-lijst?~~ Besloten: eerst een OSM-lijst, zie `docs/speelplekken-kandidaten.md`.
