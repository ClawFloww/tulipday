-- Link naar de officiële kaartverkoop van een plek (knop "Kaarten kopen" op de
-- locatiepagina). Alleen voor plekken met een eigen online ticketshop; gratis
-- plekken en plekken die alleen aan de deur verkopen blijven leeg.
-- Links gecontroleerd op 2026-12-13 via de officiële website van elke plek.

alter table public.locations
  add column if not exists ticket_url text
  check (ticket_url is null or ticket_url ~ '^https://');

update public.locations l
set ticket_url = v.url
from (values
  ('keukenhof',                  'https://tickets.keukenhof.nl/'),
  ('tulip-experience',           'https://tickets.tulipexperienceamsterdam.nl/'),
  ('frans-hals-museum',          'https://franshalsmuseum.nl/nl/tickets-openingstijden'),
  ('gemaal-de-cruquius',         'https://tickets.haarlemmermeermuseum.nl/'),
  ('hortus-botanicus-leiden',    'https://tickets.hortusleiden.nl/'),
  ('landgoed-kasteel-keukenhof', 'https://kasteelkeukenhof.combiv2.ticketcounter.eu/')
) as v(slug, url)
where l.slug = v.slug;
