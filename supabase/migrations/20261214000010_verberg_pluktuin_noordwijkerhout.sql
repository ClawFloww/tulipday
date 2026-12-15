-- De Pluktuin Noordwijkerhout (Leeweg 8) is definitief gesloten, volgens de eigen
-- website (gecontroleerd op 2026-12-15). Verbergen, niet verwijderen:
-- terugzetten kan met is_active = true.

update public.locations
set is_active = false
where slug = 'pluktuin-noordwijkerhout';

-- Controle: is_active = false
select slug, is_active from public.locations where slug = 'pluktuin-noordwijkerhout';
