-- step_free (drempelvrij, met buggy of rolstoel te bezoeken) voor de plekken waar we zeker van zijn.
-- Zonder OSM-gegevens (Overpass lag eruit), dus bewust voorzichtig: twijfelgevallen staan in
-- docs/step-free-nalopen.md en krijgen pas een label na controle.

UPDATE locations SET tags = array_append(coalesce(tags, '{}'), 'step_free')
WHERE slug IN (
  'keukenhof',                      -- verharde paden, rolstoelverhuur
  'lam-museum',                     -- modern museum met lift
  'boulevard-noordwijk',            -- verharde boulevard
  'vuurtoren-noordwijk',            -- te zien vanaf de boulevard
  'witte-kerk-noordwijkerhout',     -- fotoplek vanaf de straat
  'bloemencorso-bollenstreek',      -- te bekijken langs de straat
  'huis-ter-duin'                   -- hotel met lift en drempelvrije entree
)
AND NOT ('step_free' = ANY(coalesce(tags, '{}')));
