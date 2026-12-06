-- Have Fun Events op inactief: organiseert geboekte uitjes en workshops, geen
-- plek om binnen te lopen. Als attractie telde het in de planner als
-- cultuurstop. Niet verwijderd: weer activeren met is_active = true.

UPDATE locations
SET is_active = false
WHERE slug = 'have-fun-events';

-- Controle: is_active = false
SELECT slug, is_active FROM locations WHERE slug = 'have-fun-events';
