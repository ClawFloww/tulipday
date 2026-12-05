-- Hulsebosch Fietsverhuur op inactief: op 2026-12-05 niet te verifiëren.
--   * hulseboschfietsenverhuur.nl bestaat niet (DNS)
--   * geen online vermelding van een verhuurder op Loosterweg Zuid 7, Lisse
--   * adres niet in OpenStreetMap
-- Niet verwijderd: weer activeren met is_active = true als de verhuurder toch bestaat.

UPDATE locations
SET is_active = false
WHERE slug = 'hulsebosch-fietsverhuur';

-- Controle: 8 actieve verhuurders, Hulsebosch niet meer in de lijst
SELECT slug, is_active
FROM locations
WHERE category = 'bike_rental'
ORDER BY is_active DESC, slug;
