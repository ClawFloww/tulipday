-- Naam en postcode fietsverhuur corrigeren (gecontroleerd op 2026-12-05 in OpenStreetMap/Nominatim,
-- © OpenStreetMap contributors, ODbL; Paul Tweewielers ook vermeld door VVV Katwijk).
-- Slug blijft profile-paul-katwijk, zodat bestaande links en opgeslagen items blijven werken.

-- Drieplassenweg 1, Katwijk heet Paul Tweewielers (niet "Profile Paul Katwijk")
UPDATE locations
SET title             = 'Paul Tweewielers (Katwijk)',
    short_description = REPLACE(short_description, 'Profile Paul', 'Paul Tweewielers'),
    full_description  = REPLACE(full_description,  'Profile Paul', 'Paul Tweewielers')
WHERE slug = 'profile-paul-katwijk';

-- Veenenburgerlaan 73A, Hillegom heeft postcode 2182 DB (niet 2182 HC)
UPDATE locations
SET address = REPLACE(address, '2182 HC', '2182 DB')
WHERE slug = 'lemonbike-hillegom';

-- Controle
SELECT slug, title, address, short_description
FROM locations
WHERE slug IN ('profile-paul-katwijk', 'lemonbike-hillegom');
