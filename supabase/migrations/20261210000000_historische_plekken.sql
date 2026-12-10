-- Nieuwe categorie 'heritage': historische plekken die met de bollenteelt en het
-- ontstaan van de Bollenstreek te maken hebben (bron: overzicht van de eigenaar,
-- "Historische plekken in de Bollenstreek", 2026-12-10).
-- Op de kaart met een eigen icoon (kasteel) en kaartfilter "Historie".
-- category heeft geen CHECK-regel; het type staat in lib/types.ts (Category).
--
-- Keukenhof (park) blijft 'attraction'. Panorama Tulipland is gesloten en komt er niet in.
-- LET OP: coördinaten van de nieuwe plekken zijn geschat (geocoding was niet
-- beschikbaar) en moeten in /admin worden nagelopen. Openingstijden staan leeg.

-- ── Bestaande plekken naar de nieuwe categorie ──────────────────────────────
UPDATE locations SET category = 'heritage'
WHERE slug IN ('landgoed-kasteel-keukenhof', 'ruine-van-teylingen', 'museum-de-zwarte-tulp');

-- ── Nieuwe plekken ──────────────────────────────────────────────────────────
INSERT INTO locations
  (id, title, slug, category, latitude, longitude, address, short_description,
   access_type, is_active, is_featured, website_url, opening_hours, tags)
VALUES
  -- In de Bollenstreek
  (gen_random_uuid(), 'De Achterweg', 'achterweg-lisse', 'heritage',
   52.26150, 4.56000, 'Achterweg 24, 2161 GA Lisse',
   'Een van de oudste wegen van Lisse, uit de middeleeuwen. Hier vestigden zich veel bollenbedrijven en je ziet nog de huizen van bekende bollenfamilies.',
   'public_access', true, false, NULL, NULL,
   ARRAY['history','free']),

  (gen_random_uuid(), 'Huys Dever', 'huys-dever', 'heritage',
   52.25000, 4.56430, 'Heereweg 349A, 2161 CA Lisse',
   'Middeleeuwse woontoren uit de 14e eeuw. Laat zien hoe de streek eruitzag voordat de bollen kwamen.',
   'public_access', true, false, NULL, NULL,
   ARRAY['history','photogenic']),

  (gen_random_uuid(), 'Monumentale bollenschuur Hillegom', 'bollenschuur-zuider-leidsevaart-hillegom', 'heritage',
   52.28600, 4.57600, 'Zuider Leidsevaart 2A, Hillegom',
   'Rijksmonumentale houten bollenschuur uit 1906, gebouwd langs een zandsloot zodat mest en bollen over het water konden. Privéterrein: alleen van buitenaf te bekijken.',
   'private_view_only', true, false, NULL, NULL,
   ARRAY['history','free','photogenic']),

  (gen_random_uuid(), 'Afgezand landschap aan de Leidsevaart', 'afgezand-landschap-leidsevaart', 'heritage',
   52.27000, 4.57000, 'Leidsevaart bij de Stationsweg, Lisse',
   'Aan de oude trekvaart Haarlem–Leiden zie je het erfgoed van het landschap zelf: zandsloten, hooggelegen wegen en lange zichtlijnen, sporen van het afgraven van de oude duinen.',
   'public_access', true, false, NULL, NULL,
   ARRAY['history','nature','free','photogenic']),

  (gen_random_uuid(), 'Station Voorhout en de Oude Lijn', 'station-voorhout-oude-lijn', 'heritage',
   52.22270, 4.48550, 'Station Voorhout, Voorhout',
   'In 1842 ging de spoorlijn Haarlem–Leiden open. Tot de Tweede Wereldoorlog verdiende Voorhout vooral zijn geld met de bollenteelt.',
   'public_access', true, false, NULL, NULL,
   ARRAY['history','free']),

  -- In de omgeving
  (gen_random_uuid(), 'Hortus Botanicus Leiden', 'hortus-botanicus-leiden', 'heritage',
   52.15730, 4.48530, 'Rapenburg 73, 2311 GJ Leiden',
   'Hier liet Clusius in 1594 de eerste tulpen van Nederland bloeien. Met een nagemaakte versie van zijn tuin, de Clusiustuin.',
   'public_access', true, false, 'https://www.hortusleiden.nl/', NULL,
   ARRAY['history','nature','photogenic']),

  (gen_random_uuid(), 'Gemaal De Cruquius', 'gemaal-de-cruquius', 'heritage',
   52.33830, 4.63730, 'Cruquiusdijk 27, 2142 ER Cruquius',
   'Een van de drie stoomgemalen die in 1849–1852 de Haarlemmermeer droogpompten. Nu een museum met een van de grootste stoommachines ter wereld.',
   'public_access', true, false, 'https://www.cruquiusmuseum.nl/', NULL,
   ARRAY['history','culture','indoor']),

  (gen_random_uuid(), 'Hortus Bulborum', 'hortus-bulborum', 'heritage',
   52.56900, 4.69300, 'Zuidkerkenlaan 23a, 1906 AC Limmen',
   'Een levend museum van oude bollenrassen, sommige eeuwen oud, in het tweede bollengebied van Nederland.',
   'public_access', true, false, 'https://www.hortusbulborum.nl/', NULL,
   ARRAY['history','spring_only','photogenic']),

  (gen_random_uuid(), 'Museum Historische Tuin Aalsmeer', 'historische-tuin-aalsmeer', 'heritage',
   52.26370, 4.76050, 'Praamplein 1A, 1431 CV Aalsmeer',
   'Botanische tuin vol vergeten bloemen en planten, met rozenkassen, bijenstallen en de kleinste bloemenveiling ter wereld.',
   'public_access', true, false, NULL, NULL,
   ARRAY['history','nature']),

  (gen_random_uuid(), 'Frans Hals Museum', 'frans-hals-museum', 'heritage',
   52.37650, 4.63390, 'Groot Heiligland 62, 2011 ES Haarlem',
   'Haarlem was het centrum van de Tulpenmanie (1637). In het museum hangen schilderijen uit de Gouden Eeuw met bloemen en tulpen.',
   'public_access', true, false, 'https://www.franshalsmuseum.nl/', NULL,
   ARRAY['history','culture','indoor'])
ON CONFLICT (slug) DO NOTHING;
