-- ============================================================
-- Historische weetjes: plek of gebied
-- ============================================================
-- place: een plek die je ziet (ruïne, kasteel, vuurtoren). De app toont het
--        weetje vooruit langs de route ("Over 300 m"), alleen als de plek nog
--        vóór je ligt en hooguit radius_m van de route af.
-- area:  een weetje over een dorp of streek. Verschijnt zodra je binnen
--        radius_m van het middelpunt bent.

alter table history_facts
  add column if not exists kind text not null default 'place'
  check (kind in ('place', 'area'));

update history_facts set kind = 'area'
where slug in ('geestgrond-hillegom', 'waterleidingduinen', 'clusius-tulp', 'hongerwinter', 'bollenschuren');
