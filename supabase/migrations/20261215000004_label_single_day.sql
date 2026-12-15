-- Label single_day: plek die maar één dag per jaar iets te bieden heeft. De dagplanner
-- stelt hem niet voor, ook niet als pauze; kaart en detailpagina blijven gewoon werken.

ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tags_check;
ALTER TABLE locations ADD CONSTRAINT locations_tags_check CHECK (
  tags <@ ARRAY['nature','culture','history','photogenic','beach','kids','dogs',
                'free','indoor','spring_only','iconic',
                'playground','no_dogs','step_free',
                'corso_only','pick_garden','single_day']::text[]
);

-- Pluktuindag op 't Vierkant in Lisse: één zaterdagmiddag begin april
UPDATE locations SET tags = array_append(tags, 'single_day')
WHERE slug = 'pluktuin-lisse-centrum' AND NOT ('single_day' = ANY(tags));

-- Controle: één rij met single_day
select slug, tags from locations where 'single_day' = ANY(tags);
