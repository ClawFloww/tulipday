-- Website bij de enige parkeerplaats in de app, gecontroleerd op 2026-12-15:
-- Keukenhof meldt onder "Plan je bezoek" › "Met de fiets of motor" dat fietsen
-- gratis kunnen staan bij de stallingen op het parkeerterrein.

update public.locations
set website_url = 'https://www.keukenhof.nl/bezoek/plan-je-bezoek'
where slug = 'fietsparkeerplaats-keukenhof'
  and website_url is null;

-- Controle: één rij met de link
select slug, title, website_url from public.locations where category = 'parking' and is_active;
