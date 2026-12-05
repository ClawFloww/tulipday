-- Fietsverhuur: geschatte coördinaten (3 decimalen, ~100 m) vervangen door exacte adrespunten.
-- Bron: OpenStreetMap/Nominatim, opgezocht op 2026-12-05 (© OpenStreetMap contributors, ODbL).
-- Afwijking t.o.v. de oude waarde staat per regel.
--
-- Niet aangepast:
--   * hulsebosch-fietsverhuur: OSM kent Loosterweg Zuid 7 niet (alleen de straat); verhuurder ook online niet gevonden.
--   * fietsenverhuur-noordwijk: al gecorrigeerd in 20261205000002.

-- Lemonbike Lisse — Intratuin, Heereweg 350 (2,3 km verschoven)
UPDATE locations SET latitude = 52.2500874, longitude = 4.5428813 WHERE slug = 'lemonbike-lisse';

-- Lemonbike Hillegom — Veenenburgerlaan 73A (1,8 km verschoven; OSM-postcode is 2182 DB)
UPDATE locations SET latitude = 52.2829192, longitude = 4.5557104 WHERE slug = 'lemonbike-hillegom';

-- Lemonbike Noordwijk — Nieuwe Offemweg 2 (2A zelf niet in OSM; ~1 km verschoven)
UPDATE locations SET latitude = 52.2345721, longitude = 4.4519089 WHERE slug = 'lemonbike-noordwijk';

-- Profile Paul Katwijk — Paul Tweewielers, Drieplassenweg 1 (985 m verschoven)
UPDATE locations SET latitude = 52.2001322, longitude = 4.3918660 WHERE slug = 'profile-paul-katwijk';

-- Profile Paul Noordwijkerhout — Dorpsstraat 48 (186 m verschoven)
UPDATE locations SET latitude = 52.2615079, longitude = 4.4910689 WHERE slug = 'profile-paul-noordwijkerhout';

-- Rent-a-Bike van Dam Lisse — Stationsweg 166A, Keukenhof-ingang (347 m verschoven)
UPDATE locations SET latitude = 52.2681405, longitude = 4.5499147 WHERE slug = 'rent-a-bike-van-dam-lisse';

-- Rent-a-Bike van Dam Noordwijkerhout — Landbouwplein 10 (137 m verschoven)
UPDATE locations SET latitude = 52.2618050, longitude = 4.4935092 WHERE slug = 'rent-a-bike-van-dam-noordwijkerhout';

-- Controle
SELECT slug, address, latitude, longitude
FROM locations
WHERE category = 'bike_rental' AND is_active = true
ORDER BY slug;
