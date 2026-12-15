-- Label pick_garden: hier mag je zelf bloemen plukken (pluktuin). De locatiepagina
-- laat dan de veldregel "Pluk nooit bloemen" weg.
-- Ook: tikfout in de beschrijving van De Tulperij ("Bezokers").

ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tags_check;
ALTER TABLE locations ADD CONSTRAINT locations_tags_check CHECK (
  tags <@ ARRAY['nature','culture','history','photogenic','beach','kids','dogs',
                'free','indoor','spring_only','iconic',
                'playground','no_dogs','step_free',
                'corso_only','pick_garden']::text[]
);

UPDATE locations SET tags = array_append(tags, 'pick_garden')
WHERE slug IN ('de-tulperij', 'pluktuin-lisse-centrum', 'pluktuin-noordwijkerhout')
  AND NOT ('pick_garden' = ANY(tags));

UPDATE locations SET full_description = replace(full_description, 'Bezokers', 'Bezoekers')
WHERE slug = 'de-tulperij';

-- Controle: drie rijen met pick_garden, beschrijving met "Bezoekers"
select slug, tags, full_description from locations
where 'pick_garden' = ANY(tags);
