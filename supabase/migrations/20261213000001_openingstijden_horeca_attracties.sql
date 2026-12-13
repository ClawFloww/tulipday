-- ============================================================
-- Openingstijden voor horeca en attracties die ze nog misten
-- ============================================================
-- Opgezocht op 2026-12-13. Bron per regel. Plekken zonder betrouwbare
-- bron staan in docs/openingstijden-nalopen.md.
-- Formaat: {"mon": ["09:00","17:00"], "tue": null, ...}
-- null = gesloten, ontbrekende dag = onbekend. Sluiten om middernacht
-- schrijven we als 23:59 (isCurrentlyOpen kent geen tijden na middernacht).
-- "AND opening_hours IS NULL": overschrijft niets wat al via admin is ingevuld.

-- ── Horeca ──────────────────────────────────────────────────

-- Beachclub O: ma–do 12:00–24:00, vr–zo 11:00–24:00, hele jaar (noordwijk.info)
UPDATE locations SET opening_hours = '{"mon":["12:00","23:59"],"tue":["12:00","23:59"],"wed":["12:00","23:59"],"thu":["12:00","23:59"],"fri":["11:00","23:59"],"sat":["11:00","23:59"],"sun":["11:00","23:59"]}'
  WHERE slug = 'beachclub-o' AND opening_hours IS NULL;

-- De Smaakmaker: dagelijks 09:00–17:00 (noordwijk.info, openingstijden.nl)
UPDATE locations SET opening_hours = '{"mon":["09:00","17:00"],"tue":["09:00","17:00"],"wed":["09:00","17:00"],"thu":["09:00","17:00"],"fri":["09:00","17:00"],"sat":["09:00","17:00"],"sun":["09:00","17:00"]}'
  WHERE slug = 'de-smaakmaker' AND opening_hours IS NULL;

-- De Voliëre: dagelijks 09:00–24:00 (noordwijk.info, visitduinenbollenstreek.nl; eigen site: "dagelijks vanaf 09:00")
UPDATE locations SET opening_hours = '{"mon":["09:00","23:59"],"tue":["09:00","23:59"],"wed":["09:00","23:59"],"thu":["09:00","23:59"],"fri":["09:00","23:59"],"sat":["09:00","23:59"],"sun":["09:00","23:59"]}'
  WHERE slug = 'de-voliere' AND opening_hours IS NULL;

-- Huis ter Duin: Breakers Beach House (strandrestaurant van het hotel), dagelijks 12:00–22:00 (huisterduin.com/wine-dine)
UPDATE locations SET opening_hours = '{"mon":["12:00","22:00"],"tue":["12:00","22:00"],"wed":["12:00","22:00"],"thu":["12:00","22:00"],"fri":["12:00","22:00"],"sat":["12:00","22:00"],"sun":["12:00","22:00"]}'
  WHERE slug = 'huis-ter-duin' AND opening_hours IS NULL;

-- Café (de) Rosser: dagelijks 08:00–21:00 (eet.nu; noordwijk.info: keuken dagelijks 08:00–21:00)
UPDATE locations SET opening_hours = '{"mon":["08:00","21:00"],"tue":["08:00","21:00"],"wed":["08:00","21:00"],"thu":["08:00","21:00"],"fri":["08:00","21:00"],"sat":["08:00","21:00"],"sun":["08:00","21:00"]}'
  WHERE slug = 'cafe-de-rosser' AND opening_hours IS NULL;

-- Funky Moose: elke dag 11:00–24:00, dinsdag gesloten (funkymoose.nl)
UPDATE locations SET opening_hours = '{"mon":["11:00","23:59"],"tue":null,"wed":["11:00","23:59"],"thu":["11:00","23:59"],"fri":["11:00","23:59"],"sat":["11:00","23:59"],"sun":["11:00","23:59"]}'
  WHERE slug = 'funky-moose-restaurant' AND opening_hours IS NULL;

-- Het Alternatief: ma gesloten, di–do en zo 12:00–22:30, vr–za 12:00–23:30 (visitduinenbollenstreek.nl)
UPDATE locations SET opening_hours = '{"mon":null,"tue":["12:00","22:30"],"wed":["12:00","22:30"],"thu":["12:00","22:30"],"fri":["12:00","23:30"],"sat":["12:00","23:30"],"sun":["12:00","22:30"]}'
  WHERE slug = 'het-alternatief-eten-drinken' AND opening_hours IS NULL;

-- Hofboerderij (Kasteel Keukenhof): wo–zo 10:00–17:00, ma–di gesloten (kasteelkeukenhof.nl/bezoek/restaurant-de-hofboerderij)
UPDATE locations SET opening_hours = '{"mon":null,"tue":null,"wed":["10:00","17:00"],"thu":["10:00","17:00"],"fri":["10:00","17:00"],"sat":["10:00","17:00"],"sun":["10:00","17:00"]}'
  WHERE slug = 'hofboerderij' AND opening_hours IS NULL;

-- ── Attracties ──────────────────────────────────────────────

-- Keukenhof: 18 maart t/m 9 mei 2027 dagelijks 08:00–19:00 (keukenhof.nl). Buiten het seizoen dicht;
-- dat regelt het label spring_only, dus hier alleen de dagtijden.
UPDATE locations SET opening_hours = '{"mon":["08:00","19:00"],"tue":["08:00","19:00"],"wed":["08:00","19:00"],"thu":["08:00","19:00"],"fri":["08:00","19:00"],"sat":["08:00","19:00"],"sun":["08:00","19:00"]}'
  WHERE slug = 'keukenhof' AND opening_hours IS NULL;

-- Tulip Experience: 18 maart t/m 9 mei 2027 dagelijks 08:00–18:00 (tulipexperienceamsterdam.nl/en/faq); spring_only
UPDATE locations SET opening_hours = '{"mon":["08:00","18:00"],"tue":["08:00","18:00"],"wed":["08:00","18:00"],"thu":["08:00","18:00"],"fri":["08:00","18:00"],"sat":["08:00","18:00"],"sun":["08:00","18:00"]}'
  WHERE slug = 'tulip-experience' AND opening_hours IS NULL;

-- LAM Museum: wo, vr, za, zo 10:00–17:00; do alleen scholen; ma–di dicht (lammuseum.nl/en/tickets-prices)
UPDATE locations SET opening_hours = '{"mon":null,"tue":null,"wed":["10:00","17:00"],"thu":null,"fri":["10:00","17:00"],"sat":["10:00","17:00"],"sun":["10:00","17:00"]}'
  WHERE slug = 'lam-museum' AND opening_hours IS NULL;

-- Speeltuinvereniging Marijke: april–oktober ma–vr 13:00–17:00 (nov–mrt korter); weekend niet vermeld,
-- dus onbekend gelaten. Niet-leden €1 per kind (svmarijke.nl)
UPDATE locations SET opening_hours = '{"mon":["13:00","17:00"],"tue":["13:00","17:00"],"wed":["13:00","17:00"],"thu":["13:00","17:00"],"fri":["13:00","17:00"]}'
  WHERE slug = 'speeltuinvereniging-marijke' AND opening_hours IS NULL;
