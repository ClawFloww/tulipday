-- Pluktuin Lisse Centrum: tekst volgens wat er echt gebeurt (gecontroleerd 2026-12-15).
-- Geen seizoenspluktuin met een klein bedrag, maar een gratis pluktuindag op
-- 't Vierkant in Dorpshart Lisse: één zaterdagmiddag begin april, vanaf 12:00,
-- met ruim tienduizend tulpen (2025: 5 april; 2026: 4 april). Op = op.
-- Bron: Lisser Nieuws, 1 april 2025; Dorpshart Lisse en Bollenstreek Omroep (2026).
-- Datum van 2027 nog onbekend, dus geen vaste datum in de tekst.

update public.locations
set address           = '''t Vierkant, Dorpshart Lisse',
    short_description = 'Gratis pluktuindag op ''t Vierkant: één zaterdagmiddag in april zelf tulpen plukken.',
    full_description  = 'Elk voorjaar verandert ''t Vierkant in het centrum van Lisse één middag in een pluktuin. Op een zaterdag begin april staan er ruim tienduizend tulpen klaar en mag je vanaf 12:00 uur zelf een bosje plukken. Er is muziek en voor kinderen is er schmink. De toegang is gratis en op is op, dus kom op tijd. De datum verschijnt in het voorjaar in de agenda van Dorpshart Lisse.',
    best_visit_time   = 'Op de pluktuindag begin april, kort na 12:00',
    flower_type       = 'tulp'
where slug = 'pluktuin-lisse-centrum';

-- Controle
select slug, address, short_description, full_description, best_visit_time, flower_type
from public.locations where slug = 'pluktuin-lisse-centrum';
