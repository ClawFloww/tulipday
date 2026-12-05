-- Fietsverhuur: foute en kapotte websitelinks verbergen, adres Fietsenverhuur Noordwijk bijwerken.
-- Gecontroleerd op 2026-12-05:
--   * profilepaul.nl is een algemene vervoersblog, geen fietsverhuur → link leeg
--   * rentabikevandam-keukenhof.nl heeft een verlopen TLS-certificaat → link leeg
--   * fietsenverhuurnoordwijk.nl noemt Kabeljauwsteeg 1, Noordwijk aan Zee, dagelijks 10:00–18:00
--     (coördinaten: OpenStreetMap/Nominatim, © OpenStreetMap contributors, ODbL)
-- Zonder website_url toont de app geen websiteknop; de locaties blijven zichtbaar.

UPDATE locations
SET website_url = NULL
WHERE slug IN ('profile-paul-noordwijkerhout', 'profile-paul-katwijk', 'rent-a-bike-van-dam-lisse');

UPDATE locations
SET address       = 'Kabeljauwsteeg 1, 2202 GA Noordwijk',
    latitude      = 52.2429494,
    longitude     = 4.4327240,
    opening_hours = '{"mon":["10:00","18:00"],"tue":["10:00","18:00"],"wed":["10:00","18:00"],"thu":["10:00","18:00"],"fri":["10:00","18:00"],"sat":["10:00","18:00"],"sun":["10:00","18:00"]}'
WHERE slug = 'fietsenverhuur-noordwijk';

-- Controle
SELECT slug, website_url, address, latitude, longitude
FROM locations
WHERE category = 'bike_rental' AND is_active = true
ORDER BY slug;
