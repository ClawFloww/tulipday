-- Labels voor "Houd rekening met" in de planner (ontwerp 2026-12-08-planner-rekening-mee-design.md)
--
--   playground  speeltuin of speelbos; alleen als pauzevoorstel, nooit als gewone stop
--   no_dogs     honden niet toegestaan (we labelen de uitzonderingen, niet alles waar het wel mag)
--   step_free   drempelvrij: met buggy of rolstoel te bezoeken

ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tags_check;
ALTER TABLE locations ADD CONSTRAINT locations_tags_check CHECK (
  tags <@ ARRAY['nature','culture','history','photogenic','beach','kids','dogs',
                'free','indoor','spring_only','iconic',
                'playground','no_dogs','step_free']::text[]
);

-- Plekken waar honden zeker niet mogen: Keukenhof, de musea, binnenattractie en pluktuinen.
-- Graag nalopen en aanvullen.
UPDATE locations SET tags = array_append(tags, 'no_dogs')
WHERE slug IN (
  'keukenhof',
  'lam-museum',
  'museum-de-zwarte-tulp',
  'tulip-experience',
  'pluktuin-lisse-centrum',
  'pluktuin-noordwijkerhout'
)
AND NOT ('no_dogs' = ANY(tags));
