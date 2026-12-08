-- Speelplekken voor het pauzevoorstel "Tijd voor de kids?" (keuze eigenaar uit docs/speelplekken-kandidaten.md)
--
-- Coördinaten, websites, openingstijden en "gratis"/"rolstoel" komen uit OpenStreetMap
-- (© OpenStreetMap contributors, ODbL), opgehaald 2026-12-08. Openingstijden graag nalopen.
-- Kinderboerderijen: label kids (belevenis). Speeltuinen: kids + playground (even rennen,
-- alleen als pauzevoorstel, nooit als gewone stop).

INSERT INTO locations
  (id, title, slug, category, latitude, longitude, address, short_description,
   access_type, is_active, is_featured, website_url, opening_hours, tags)
VALUES
  (gen_random_uuid(), 'Kinderboerderij Saksenhoeve', 'kinderboerderij-saksenhoeve', 'attraction',
   52.22570, 4.52476, NULL,
   'Kinderboerderij in Sassenheim. Brasserie Hemels ligt op een paar minuten lopen.',
   'public_access', true, false, NULL, NULL,
   ARRAY['kids']),

  (gen_random_uuid(), 'Kinderboerderij Poelepetaat', 'kinderboerderij-poelepetaat', 'attraction',
   52.26650, 4.53872, NULL,
   'Kinderboerderij op Landgoed Kasteel Keukenhof, vlak bij de Hofboerderij.',
   'public_access', true, false, 'https://kasteelkeukenhof.nl/nl/faciliteiten/kinderboerderij/', NULL,
   ARRAY['kids']),

  (gen_random_uuid(), 'Kinderboerderij De Klaprooshof', 'kinderboerderij-de-klaprooshof', 'attraction',
   52.22187, 4.48653, 'Klaprooshof (t/o 4), 2215 DM Voorhout',
   'Gratis kinderboerderij midden in Voorhout.',
   'public_access', true, false, 'https://kinderboerderijvoorhout.nl/', NULL,
   ARRAY['kids', 'free']),

  (gen_random_uuid(), 'Kinderboerderij ''t Schaapsherdertje', 'kinderboerderij-t-schaapsherdertje', 'attraction',
   52.23512, 4.43726, NULL,
   'Gratis kinderboerderij in Noordwijk, rolstoeltoegankelijk. Open op woensdag, vrijdag en zaterdag.',
   'public_access', true, false, NULL,
   '{"mon": null, "tue": null, "wed": ["09:30", "16:30"], "thu": null, "fri": ["12:00", "16:30"], "sat": ["10:00", "14:30"], "sun": null}'::jsonb,
   ARRAY['kids', 'free', 'step_free']),

  (gen_random_uuid(), 'Speeltuin De Duinrand', 'speeltuin-de-duinrand', 'attraction',
   52.30423, 4.54514, NULL,
   'Speeltuin in De Zilk, elke dag open. Cafetaria de Zilk ligt om de hoek.',
   'public_access', true, false, 'https://www.speeltuindezilk.nl/',
   '{"mon": ["10:00", "18:00"], "tue": ["10:00", "18:00"], "wed": ["10:00", "18:00"], "thu": ["10:00", "18:00"], "fri": ["10:00", "18:00"], "sat": ["10:00", "18:00"], "sun": ["10:00", "18:00"]}'::jsonb,
   ARRAY['kids', 'playground']),

  (gen_random_uuid(), 'Speeltuinvereniging Marijke', 'speeltuinvereniging-marijke', 'attraction',
   52.25823, 4.56155, NULL,
   'Speeltuin van speeltuinvereniging Marijke in Lisse.',
   'public_access', true, false, 'https://svmarijke.nl', NULL,
   ARRAY['kids', 'playground'])
ON CONFLICT (slug) DO NOTHING;
