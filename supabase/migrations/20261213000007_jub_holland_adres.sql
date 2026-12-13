-- JUB Holland zit op Robijnslaan 43, niet Gladiolenstraat 3 (eigen website,
-- beursvermelding en Google). Coördinaten: PDOK Locatieserver (BAG), 2026-12-13.

update public.locations
set address   = 'Robijnslaan 43, 2211 TG Noordwijkerhout',
    latitude  = 52.262921,
    longitude = 4.509249
where slug = 'jub-holland';
