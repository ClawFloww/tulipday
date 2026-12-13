# Openingstijden nalopen

Op 2026-12-13 zijn openingstijden opgezocht voor actieve horeca en attracties die ze nog misten (migratie `20261213000001_openingstijden_horeca_attracties.sql`). Daarin staan alleen plekken met een bron op de eigen website of de VVV-site (noordwijk.info, visitduinenbollenstreek.nl). Hieronder de plekken waarvoor geen betrouwbare bron te vinden was.

Vul ze in via admin of met:

```sql
UPDATE locations SET opening_hours = '{"mon":["09:00","17:00"],"tue":null, ...}'
WHERE slug = '<slug>';
```

`null` = gesloten, ontbrekende dag = onbekend. Sluiten om middernacht: `23:59`.

## Horeca: niets of te oud gevonden
- [ ] `t-zeepaardje` ('t Zeepaardje, De Grent 16-18): geen website of vermelding als zaak; alleen als stop in een literaire route. Bestaat het nog?
- [ ] `papa-ito-fusion-gastrobar`: geen tijden op noordwijk.info; papaito.nl stuurt door naar een vreemde site (niet linken!)
- [ ] `de-koele-costa`: alleen spinach.guide (dagelijks 09:00–20:30); volgens Airbnb alleen april–oktober open
- [ ] `de-bollenstreek-lunch-more`: alleen vergunningen uit 2025, geen tijden
- [ ] `de-soete-suikerbol` (Hillegom): eet.nu zegt ma dicht, di–do 17:00–22:00, vr–zo 12:00–22:00, maar zonder datum (laatste review 2019); eigen site is desoete.nl
- [ ] `evi-deli`: eigen site zegt "08:00 tot 16:00" zonder dagen; Wanderlog: di–vr 08–16, za 09–16, zo–ma dicht
- [ ] `op-eigen-wijze` (Sassenheim): geen werkende website, geen tijden
- [ ] `dorpshart-lisse-vierkant`: plein met meerdere zaken, geen eigen tijden (categorie horeca klopt eigenlijk niet)

## Attracties: niets gevonden of vraag over de plek zelf
- [ ] `boerhaave-voorhout`: Herenstraat 57 is café-restaurant Boerhaave (wo–do 15:00–24:00, vr–za 15:00–00:30, zo 15:00–21:30, ma–di alleen feesten; boerhaave-voorhout.nl), geen historische plek. Categorie/label `history` nalopen
- [ ] `jub-holland`: bollenbedrijf zonder bezoekerstijden; adres op hun site is Robijnslaan 43, niet Gladiolenstraat 3. Is het een attractie?
- [ ] `reuzenrad-bella-vista`: stond er t/m september 2026 (dagelijks 11:00–23:00). Komt het in 2027 terug? Anders deactiveren
- [ ] `kinderboerderij-de-klaprooshof`: website zonder tijden
- [ ] `kinderboerderij-poelepetaat`: niet genoemd op kasteelkeukenhof.nl (landgoed dagelijks 08:00–19:30, dierenweide niet te betreden)
- [ ] `kinderboerderij-saksenhoeve`: niets gevonden; Kidsproof noemt een kinderboerderij in Park Rusthoff, dagelijks 13:30–17:00 (oud)
- [ ] `sint-bartholomeuskerk-voorhout`: parochiesite onbereikbaar; geen bezoektijden
- [ ] `speeltuinvereniging-marijke`: weekend niet vermeld (nu onbekend); nov–mrt ma, di, do 15:00–17:00, wo, vr 13:00–17:00

## Geen openingstijden nodig
Altijd vrij te bezoeken of een evenement: `bloemencorso-bollenstreek`, `bloemenmozaieken-de-zilk`, `voorhout-bloemendorp`, `kasteel-leeuwenhorst` (het kasteel bestaat niet meer; landgoed Nieuw Leeuwenhorst is een openbaar wandelgebied).

## Ook opgevallen
- In admin verschijnt het veld voor openingstijden alleen bij horeca of als er al tijden staan (`app/admin/page.tsx`). Attracties zonder tijden kun je daar dus niet invullen.
- Migratie `20260425000001_attraction_opening_hours.sql` had al tijden voor o.a. Keukenhof, JUB en LAM, maar die stonden niet in de database.
