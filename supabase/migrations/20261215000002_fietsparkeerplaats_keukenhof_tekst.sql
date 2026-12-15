-- Fietsparkeerplaats Keukenhof: adres en teksten volgens keukenhof.nl
-- ("Plan je bezoek" › "Met de fiets of motor", gecontroleerd op 2026-12-15):
-- fietsen en motoren staan gratis bij de stallingen op het parkeerterrein van
-- Keukenhof (Stationsweg 166A); een fietsaccu opladen kan niet.
-- Weg: "Stationsweg 5", toiletten, "officiële Bollenstreek fietsroute" en
-- "Geen autoparkeren hier" (de stallingen staan juist op het autoparkeerterrein).

update public.locations
set address           = 'Stationsweg 166A, 2161 AM Lisse',
    short_description = 'Gratis fietsenstalling op het parkeerterrein van Keukenhof.',
    full_description  = 'Fietsen en motoren kun je gratis stallen bij de stallingen op het parkeerterrein van Keukenhof. Een handige plek om je fiets neer te zetten voor een bezoek aan het park of een tocht langs de bollenvelden. Een fietsaccu opladen kan hier niet.',
    parking_info      = 'Gratis fietsen en motoren stallen. Opladen van een fietsaccu kan niet.'
where slug = 'fietsparkeerplaats-keukenhof';

-- Controle
select slug, address, short_description, full_description, parking_info
from public.locations where slug = 'fietsparkeerplaats-keukenhof';
