# Openingstijden nalopen

Op 2026-12-13 zijn openingstijden opgezocht voor actieve horeca en attracties die ze nog misten (migratie `20261213000001_openingstijden_horeca_attracties.sql`). Daarin staan alleen plekken met een bron op de eigen website of de VVV-site (noordwijk.info, visitduinenbollenstreek.nl). Hieronder de plekken waarvoor geen betrouwbare bron te vinden was.

Vul ze in via admin of met:

```sql
UPDATE locations SET opening_hours = '{"mon":["09:00","17:00"],"tue":null, ...}'
WHERE slug = '<slug>';
```

`null` = gesloten, ontbrekende dag = onbekend. Sluiten om middernacht: `23:59`.

## Horeca: nog open
Op 2026-12-14 zijn zeven zaken (aan)gevuld vanaf hun eigen website (migratie `20261214000002_openingstijden_horeca_aanvulling.sql`). Over:
- [ ] `de-koele-costa`: geen tijden op dekoelecosta.nl; spinach.guide: do 09:00–19:00, vr–za 09:00–20:30; seizoen onduidelijk
- [ ] `evi-deli`: eigen site zegt "08:00 tot 16:00" zonder dagen; Wanderlog: di–vr 08–16, za 09–16, zo–ma dicht
- [ ] `op-eigen-wijze` (Sassenheim): opeigenwijze.nl heeft een certificaatfout, geen tijden gevonden
- [ ] `brasserie-hemels` (Sassenheim): alleen maandag ingevuld (12:00–17:00); eigen site niet te lezen; eet.nu: ma 12:00–16:00, di–za 10:00–16:00, zo dicht
- [ ] `t-zeepaardje`: nu de wintertijden; in het voorjaar de zomertijden invullen (ma–do vanaf 19:00, vr–za vanaf 10:00, zo vanaf 09:00; zeepaardje.nl/openingstijden)
- [ ] `dorpshart-lisse-vierkant`: plein met meerdere zaken, geen eigen tijden (categorie horeca klopt eigenlijk niet)

## Attracties: niets gevonden of vraag over de plek zelf
- [ ] `boerhaave-voorhout`: Herenstraat 57 is café-restaurant Boerhaave (wo–do 15:00–24:00, vr–za 15:00–00:30, zo 15:00–21:30, ma–di alleen feesten; boerhaave-voorhout.nl), geen historische plek. Categorie/label `history` nalopen
- [ ] `jub-holland`: bollenbedrijf zonder bezoekerstijden (adres aangepast naar Robijnslaan 43). Is het een attractie?
- [ ] `reuzenrad-bella-vista`: stond er t/m september 2026 (dagelijks 11:00–23:00). Komt het in 2027 terug? Anders deactiveren
- [ ] `kinderboerderij-de-klaprooshof`: website zonder tijden
- [ ] `kinderboerderij-poelepetaat`: niet genoemd op kasteelkeukenhof.nl (landgoed dagelijks 08:00–19:30, dierenweide niet te betreden)
- [ ] `kinderboerderij-saksenhoeve`: niets gevonden; Kidsproof noemt een kinderboerderij in Park Rusthoff, dagelijks 13:30–17:00 (oud)
- [ ] `sint-bartholomeuskerk-voorhout`: parochiesite onbereikbaar; geen bezoektijden
- [ ] `speeltuinvereniging-marijke`: weekend niet vermeld (nu onbekend); nov–mrt ma, di, do 15:00–17:00, wo, vr 13:00–17:00

## Geen openingstijden nodig
Altijd vrij te bezoeken of een evenement: `bloemencorso-bollenstreek`, `bloemenmozaieken-de-zilk`, `voorhout-bloemendorp`, `kasteel-leeuwenhorst` (het kasteel bestaat niet meer; landgoed Nieuw Leeuwenhorst is een openbaar wandelgebied).

## Ook opgevallen
- Sinds 2026-12-13 verschijnt het veld voor openingstijden in admin ook bij attracties.
- Migratie `20260425000001_attraction_opening_hours.sql` had al tijden voor o.a. Keukenhof, JUB en LAM, maar die stonden niet in de database.
