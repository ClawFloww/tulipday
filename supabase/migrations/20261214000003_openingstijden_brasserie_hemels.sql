-- Brasserie Hemels (Sassenheim): had alleen maandag (12:00–17:00).
-- Bron: eet.nu, gelezen op 2026-12-14 (pagina zonder datum; eigen site niet te lezen).
-- Overschrijft geen volledig ingevulde week.
update public.locations
set opening_hours = '{"mon":["12:00","16:00"],"tue":["10:00","16:00"],"wed":["10:00","16:00"],"thu":["10:00","16:00"],"fri":["10:00","16:00"],"sat":["10:00","16:00"],"sun":null}'::jsonb
where slug = 'brasserie-hemels'
  and (opening_hours is null
       or not (opening_hours ?& array['mon','tue','wed','thu','fri','sat','sun']));

-- Controle
select slug, opening_hours from public.locations where slug = 'brasserie-hemels';
