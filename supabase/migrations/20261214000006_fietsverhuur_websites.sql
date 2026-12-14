-- Website van Profile Paul Katwijk: de winkel heet nu Paul Tweewielers, zelfde adres
-- (Drieplassenweg 1) en telefoonnummer, met een eigen verhuurpagina.
-- Alle actieve verhuurders zijn op 2026-12-14 nagelopen; de andere links kloppen nog.
--
-- Bewust leeg:
--   rent-a-bike-van-dam-lisse: rentabikevandam-keukenhof.nl en keukenhof.rentabikevandam.nl
--     hebben een ongeldig certificaat; rentabikevandam.nl noemt alleen Noordwijkerhout.
--   profile-paul-noordwijkerhout: geen website of vermelding gevonden op Dorpsstraat 48.

update public.locations
set website_url = 'https://www.paultweewielers.nl/verhuur/'
where slug = 'profile-paul-katwijk'
  and website_url is null;

-- Controle: alle actieve verhuurders. Verwacht: alleen de twee hierboven zonder website.
select slug, title, website_url from public.locations
where category = 'bike_rental' and is_active
order by website_url is null desc, slug;
