-- Profile Paul Noordwijkerhout: zelfde website als de vestiging in Katwijk
-- (opgave van de eigenaar van TulipDay, 2026-12-14).

update public.locations
set website_url = 'https://www.paultweewielers.nl/verhuur/'
where slug = 'profile-paul-noordwijkerhout'
  and website_url is null;

-- Controle: actieve verhuurders zonder website. Verwacht: alleen rent-a-bike-van-dam-lisse.
select slug, title from public.locations
where category = 'bike_rental' and is_active and website_url is null;
