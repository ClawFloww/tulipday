-- Officiële website per attractie en historische plek (knop "Bezoek website" op
-- de locatiepagina en in het kaartblad). Elke site geopend en gecontroleerd op
-- 2026-12-14. "website_url is null": overschrijft niets wat al is ingevuld.
--
-- Bewust leeg:
--   achterweg-lisse, afgezand-landschap-leidsevaart, station-voorhout-oude-lijn,
--   bollenschuur-zuider-leidsevaart-hillegom, voorhout-bloemendorp: geen eigen site.
--   reuzenrad-bella-vista: in september 2026 afgebroken en vertrokken uit Noordwijk.

update public.locations l
set website_url = v.url
from (values
  -- Attracties
  ('bloemencorso-bollenstreek',          'https://bloemencorso-bollenstreek.nl/'),
  ('bloemenmozaieken-de-zilk',           'https://www.feestcommissiedezilk.nl/mozaiekwedstrijd-de-zilk/'),
  ('jub-holland',                        'https://www.jubholland.nl/'),
  -- Het kasteel bestaat niet meer; dit is de beheerder van het landgoed
  ('kasteel-leeuwenhorst',               'https://www.zuidhollandslandschap.nl/gebied/landgoed-nieuw-leeuwenhorst'),
  ('keukenhof',                          'https://www.keukenhof.nl/'),
  ('kinderboerderij-saksenhoeve',        'https://parkrusthoff.nl/kinderboerderij-saksenhoeve/'),
  ('kinderboerderij-t-schaapsherdertje', 'https://kinderboerderijnoordwijk.nl/'),
  ('lam-museum',                         'https://www.lammuseum.nl/'),
  ('sint-bartholomeuskerk-voorhout',     'https://parochiesintmaarten.nl/onze-kerken/sint-bartholomeus/'),
  ('tulip-experience',                   'https://www.tulipexperienceamsterdam.nl/'),
  -- Historische plekken
  ('historische-tuin-aalsmeer',          'https://www.historischetuinaalsmeer.nl/'),
  ('huys-dever',                         'https://www.huysdever.nl/'),
  ('landgoed-kasteel-keukenhof',         'https://www.kasteelkeukenhof.nl/'),
  ('museum-de-zwarte-tulp',              'https://museumdezwartetulp.nl/'),
  ('ruine-van-teylingen',                'https://www.kasteelteylingen.nl/')
) as v(slug, url)
where l.slug = v.slug
  and l.website_url is null;

-- Gemaal De Cruquius: de oude link gaat naar een verouderde pagina; het museum
-- zelf (openingstijden, prijzen) zit nu op cruquius-museum.nl.
update public.locations
set website_url = 'https://cruquius-museum.nl/'
where slug = 'gemaal-de-cruquius'
  and website_url = 'https://www.cruquiusmuseum.nl/';

-- Controle: attracties en historische plekken zonder website. Verwacht: alleen
-- de zes plekken die hierboven bewust leeg zijn gelaten.
select slug, title from public.locations
where category in ('attraction', 'heritage') and is_active and website_url is null
order by slug;
