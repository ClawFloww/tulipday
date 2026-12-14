-- Website van De Tulperij, gecontroleerd op 2026-12-14. Het enige bloemenveld met een
-- eigen site: de andere zijn percelen langs een weg. Bewust leeg:
--   pluktuin-noordwijkerhout: volgens de eigen site definitief gesloten.
--   pluktuin-lisse-centrum: jaarlijks evenement op 't Vierkant, geen eigen site.

update public.locations
set website_url = 'https://detulperij.nl/'
where slug = 'de-tulperij'
  and website_url is null;

-- Controle: bloemenvelden met een website. Verwacht: de-tulperij.
select slug, title, website_url from public.locations
where category = 'flower_field' and is_active and website_url is not null;
