-- Labels voor locaties, naast de hoofdcategorie (category blijft het type).
-- Vaste lijst Engelse sleutels; de app vertaalt ze. Bedoeld voor kaartfilters,
-- de vibes van de planner en de groepsvraag (gezin).
--
--   nature, culture, history, photogenic, beach  → onderwerp (planner-vibes)
--   kids        kindvriendelijk (speelhoek, pannenkoeken, pluktuin, event voor gezinnen)
--   dogs        hond welkom (alleen als de beschrijving het zegt)
--   free        gratis te bekijken of te bezoeken
--   indoor      binnen te doen, ook bij regen (horeca niet meegeteld)
--   spring_only alleen in het voorjaar de moeite waard
--   iconic      must-see voor wie hier voor het eerst is

ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';

ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tags_check;
ALTER TABLE locations ADD CONSTRAINT locations_tags_check CHECK (
  tags <@ ARRAY['nature','culture','history','photogenic','beach','kids','dogs',
                'free','indoor','spring_only','iconic']::text[]
);

CREATE INDEX IF NOT EXISTS idx_locations_tags ON locations USING gin (tags);

-- ── Bloemenvelden: op regels ─────────────────────────────────────────────────
-- Alle velden alleen in het voorjaar; vanaf de weg = gratis; fotoscore ≥ 4 = fotogeniek.
UPDATE locations SET tags = ARRAY['spring_only']
  || CASE WHEN access_type = 'roadside_only' THEN ARRAY['free'] ELSE ARRAY[]::text[] END
  || CASE WHEN coalesce(photo_score, 0) >= 4 THEN ARRAY['photogenic'] ELSE ARRAY[]::text[] END
WHERE category = 'flower_field';

-- Velden die je op mag: showtuin en pluktuinen
UPDATE locations SET tags = ARRAY['spring_only','kids','photogenic'] WHERE slug = 'de-tulperij';
UPDATE locations SET tags = ARRAY['spring_only','kids'] WHERE slug IN ('pluktuin-noordwijkerhout', 'pluktuin-lisse-centrum');

-- ── Attracties ───────────────────────────────────────────────────────────────
UPDATE locations SET tags = ARRAY['iconic','spring_only','kids','photogenic']                    WHERE slug = 'keukenhof';
UPDATE locations SET tags = ARRAY['iconic','spring_only','free','kids','culture','photogenic']   WHERE slug = 'bloemencorso-bollenstreek';
UPDATE locations SET tags = ARRAY['spring_only','free','kids','culture','photogenic']            WHERE slug = 'bloemenmozaieken-de-zilk';
UPDATE locations SET tags = ARRAY['spring_only','kids','indoor','photogenic']                    WHERE slug = 'tulip-experience';
UPDATE locations SET tags = ARRAY['history','nature','free','kids','photogenic']                 WHERE slug = 'landgoed-kasteel-keukenhof';
UPDATE locations SET tags = ARRAY['history','nature','photogenic']                               WHERE slug = 'ruine-van-teylingen';
UPDATE locations SET tags = ARRAY['culture','indoor']                                            WHERE slug = 'lam-museum';
UPDATE locations SET tags = ARRAY['culture','history','indoor']                                  WHERE slug = 'museum-de-zwarte-tulp';
UPDATE locations SET tags = ARRAY['culture']                                                     WHERE slug = 'jub-holland';
UPDATE locations SET tags = ARRAY['history']                                                     WHERE slug IN ('kasteel-leeuwenhorst', 'boerhaave-voorhout');
UPDATE locations SET tags = ARRAY['history','culture']                                           WHERE slug IN ('sint-bartholomeuskerk-voorhout', 'voorhout-bloemendorp');
UPDATE locations SET tags = ARRAY['kids','photogenic']                                           WHERE slug = 'reuzenrad-bella-vista';

-- ── Fotoplekken ──────────────────────────────────────────────────────────────
UPDATE locations SET tags = ARRAY['iconic','spring_only','photogenic']                           WHERE slug = 'the-tulip-barn';
UPDATE locations SET tags = ARRAY['iconic','history','free','photogenic']                        WHERE slug = 'windmolen-de-zwaan';
UPDATE locations SET tags = ARRAY['spring_only','free','photogenic']
  WHERE slug IN ('loosterweg-zuid-tulpenvelden', '3e-loosterweg-tulpenstrook', 'oude-herenweg-bollenvelden');
UPDATE locations SET tags = ARRAY['history','beach','free','photogenic']                         WHERE slug = 'vuurtoren-noordwijk';
UPDATE locations SET tags = ARRAY['beach','free','photogenic']                                   WHERE slug = 'boulevard-noordwijk';
UPDATE locations SET tags = ARRAY['history','free','photogenic']                                 WHERE slug = 'witte-kerk-noordwijkerhout';
UPDATE locations SET tags = ARRAY['history','nature','free','photogenic']                        WHERE slug = 'hogeveense-molen';
UPDATE locations SET tags = ARRAY['nature','free']                                               WHERE slug = 'keukenhofbos';

-- ── Horeca ───────────────────────────────────────────────────────────────────
UPDATE locations SET tags = ARRAY['kids'] WHERE slug IN (
  'pannenkoekenboerderij-de-tulp', 'de-soete-suikerbol', 'langs-berg-en-dal',
  'brasserie-cafetaria-family-lisse', 'cafetaria-de-zilk', 'ijssalon-min12');
UPDATE locations SET tags = ARRAY['dogs'] WHERE slug IN ('welgelegen-kitchen-drinks', 'de-smaakmaker');
UPDATE locations SET tags = ARRAY['beach'] WHERE slug IN (
  'strandclub-witsand', 'branding-beach-club', 'tulum', 'alexander-beach-club', 'beachclub-o', 'huis-ter-duin');

-- ── Overig ───────────────────────────────────────────────────────────────────
UPDATE locations SET tags = ARRAY['free'] WHERE slug = 'fietsparkeerplaats-keukenhof';
