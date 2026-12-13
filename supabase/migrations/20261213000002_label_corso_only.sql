-- Label corso_only: plek is alleen tijdens de Bloemencorso-periode een attractie
-- (isCorsoVisible in lib/corsoData.ts). Daarbuiten verbergt de app hem uit kaart,
-- homepage, veegkaarten en planner; de detailpagina blijft bereikbaar.

ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tags_check;
ALTER TABLE locations ADD CONSTRAINT locations_tags_check CHECK (
  tags <@ ARRAY['nature','culture','history','photogenic','beach','kids','dogs',
                'free','indoor','spring_only','iconic',
                'playground','no_dogs','step_free',
                'corso_only']::text[]
);

-- JUB Holland (Noordwijkerhout): alleen tijdens de corso
UPDATE locations SET tags = array_append(tags, 'corso_only')
WHERE slug = 'jub-holland' AND NOT ('corso_only' = ANY(tags));
