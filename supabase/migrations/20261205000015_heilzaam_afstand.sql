-- Heilzaam Noordwijk Route: afstand en duur volgen de routelijn.
-- Na 20261205000012–14 (heen-en-terugstukken eruit) is de lijn 6,4 km; de app
-- noemde nog 9 km. Duur naar rato van het oude tempo (108 min / 9 km = 12 min/km).
-- Categorie blijft Middellang.

UPDATE routes
SET distance_km      = 6.4,
    duration_minutes = 75,
    description      = replace(description, 'wandeling van 9 km', 'wandeling van 6,4 km')
WHERE slug = 'heilzaam-noordwijk-route'
  AND distance_km = 9;
