-- Aanvulling op 20261213000004: drie plekken die pas met een gerichte
-- zoekopdracht gevonden zijn (gecontroleerd op 2026-12-13).
-- Keukenhof blijft leeg: Google gaf alleen onderdelen terug (kasteel, molen,
-- speelplaats, winkel), niet het park zelf.

update public.locations l
set google_place_id = v.place_id
from (values
  ('kinderboerderij-poelepetaat', 'ChIJX3LWoAPCxUcRQLmWtfnJDug'),
  ('jub-holland',                 'ChIJYT7zMOjBxUcRli9yM7zEE8w'),
  ('reuzenrad-bella-vista',       'ChIJD9AQdgDBxUcRaXylf3sV2aw')
) as v(slug, place_id)
where l.slug = v.slug;
