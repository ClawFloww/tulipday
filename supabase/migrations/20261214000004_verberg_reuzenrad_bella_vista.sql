-- Reuzenrad Bella Vista is in september 2026 afgebroken en vertrokken uit Noordwijk
-- (Bollenstreek Omroep, 2 september 2026). Verbergen, niet verwijderen:
-- terugzetten kan met is_active = true.

update public.locations
set is_active = false
where slug = 'reuzenrad-bella-vista';

-- Controle: is_active = false
select slug, is_active from public.locations where slug = 'reuzenrad-bella-vista';
