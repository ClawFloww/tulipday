-- Officiële website per fotoplek (knop "Bezoek website" op de locatiepagina en in het
-- kaartblad). Elke site geopend en gecontroleerd op 2026-12-14.
-- "website_url is null": overschrijft niets wat al is ingevuld.
--
-- Bewust leeg (straat, veld of boulevard zonder eigen site):
--   3e-loosterweg-tulpenstrook, loosterweg-zuid-tulpenvelden,
--   oude-herenweg-bollenvelden, boulevard-noordwijk.

update public.locations l
set website_url = v.url
from (values
  ('the-tulip-barn',             'https://thetulipbarn.com/'),
  ('vuurtoren-noordwijk',        'https://www.vuurtorennoordwijk.nl/'),
  ('witte-kerk-noordwijkerhout', 'https://dewittekerk.nl/'),
  -- Eigenaar van de molen
  ('hogeveense-molen',           'https://www.rijnlandsemolenstichting.nl/onze-molens/hogeveensemolen'),
  -- Beheerder van het bos
  ('keukenhofbos',               'https://www.zuidhollandslandschap.nl/gebied/keukenhofbosch')
) as v(slug, url)
where l.slug = v.slug
  and l.website_url is null;

-- Controle: alle actieve fotoplekken. Verwacht: alleen de vier hierboven zonder website.
select slug, title, website_url from public.locations
where category = 'photo_spot' and is_active
order by website_url is null desc, slug;
