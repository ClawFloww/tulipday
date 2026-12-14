-- ============================================================
-- Openingstijden horeca: ontbrekende en half ingevulde weken
-- ============================================================
-- Opgezocht op 2026-12-14, alleen op de eigen website van elke zaak.
-- null = gesloten. Sluiten om of na middernacht schrijven we als 23:59
-- (isCurrentlyOpen kent geen tijden na middernacht).
-- Overschrijft geen volledig ingevulde week: alleen rijen zonder tijden
-- of met ontbrekende dagen.

update public.locations l
set opening_hours = v.hours::jsonb
from (values
  -- zeepaardje.nl/openingstijden: wintermaanden. Zomer (zonder datums op de site):
  -- ma–do vanaf 19:00, vr–za vanaf 10:00, zo vanaf 09:00. Sluit om 02:00 of 04:00.
  ('t-zeepaardje',
   '{"mon":null,"tue":null,"wed":["19:00","23:59"],"thu":["19:00","23:59"],"fri":["16:00","23:59"],"sat":["11:00","23:59"],"sun":["09:00","23:59"]}'),
  -- papa-ito.nl: vr en za tot 01:00, andere dagen tot 00:00
  ('papa-ito-fusion-gastrobar',
   '{"mon":["17:00","23:59"],"tue":null,"wed":null,"thu":["17:00","23:59"],"fri":["17:00","23:59"],"sat":["16:00","23:59"],"sun":["15:00","23:59"]}'),
  -- lunchbollenstreek.nl (dicht van 28 december 2026 t/m 4 januari 2027)
  ('de-bollenstreek-lunch-more',
   '{"mon":null,"tue":["11:00","17:00"],"wed":["11:00","17:00"],"thu":["11:00","17:00"],"fri":["11:00","22:00"],"sat":["11:00","20:00"],"sun":null}'),
  -- desoete.nl
  ('de-soete-suikerbol',
   '{"mon":null,"tue":["17:00","21:00"],"wed":["12:00","21:00"],"thu":["12:00","21:00"],"fri":["12:00","22:00"],"sat":["12:00","22:00"],"sun":["12:00","21:00"]}'),
  -- browniesanddownies.nl/noordwijkerhout (had alleen maandag)
  ('brownies-downies-noordwijkerhout',
   '{"mon":["11:00","17:00"],"tue":["09:30","17:00"],"wed":["09:30","17:00"],"thu":["09:30","17:00"],"fri":["09:30","17:00"],"sat":["09:00","17:00"],"sun":null}'),
  -- baristacafe.nl/vestiging/lisse (had alleen zondag en maandag)
  ('barista-cafe-lisse',
   '{"mon":["10:00","17:00"],"tue":["09:00","17:00"],"wed":["09:00","17:00"],"thu":["09:00","17:00"],"fri":["09:00","17:00"],"sat":["09:00","17:00"],"sun":["10:00","17:00"]}'),
  -- t-soldaatje.nl (had alleen woensdag en donderdag); ma–di alleen groepen vanaf 25 personen
  ('t-soldaatje',
   '{"mon":null,"tue":null,"wed":["17:00","23:00"],"thu":["17:00","23:00"],"fri":["17:00","23:00"],"sat":["17:00","23:00"],"sun":["17:00","23:00"]}')
) as v(slug, hours)
where l.slug = v.slug
  and (l.opening_hours is null
       or not (l.opening_hours ?& array['mon','tue','wed','thu','fri','sat','sun']));

-- Controle: horeca zonder volledige week. Verwacht: brasserie-hemels, de-koele-costa,
-- dorpshart-lisse-vierkant, evi-deli en op-eigen-wijze.
select slug, title, opening_hours from public.locations
where category = 'food' and is_active
  and (opening_hours is null
       or not (opening_hours ?& array['mon','tue','wed','thu','fri','sat','sun']))
order by slug;
