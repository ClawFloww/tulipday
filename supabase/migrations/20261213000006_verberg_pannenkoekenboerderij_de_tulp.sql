-- Pannenkoekenboerderij De Tulp (Tulpstraat 12, Lisse) komt uit de eerste
-- testgegevens en is bij Google niet te vinden. Verbergen, niet verwijderen:
-- terugzetten kan met is_active = true.

update public.locations
set is_active = false
where slug = 'pannenkoekenboerderij-de-tulp';
