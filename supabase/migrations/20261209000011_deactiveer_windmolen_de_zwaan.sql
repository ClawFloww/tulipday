-- "Windmolen De Zwaan & Tulpenveld" ligt niet in de Bollenstreek (adres Aalsmeer,
-- coördinaten bij Zaandam, 25 km van het dichtstbijzijnde dorp). In de planner gaf dat
-- routes van één stop of een grote omweg. Uitzetten, niet verwijderen.

UPDATE locations SET is_active = false
WHERE slug = 'windmolen-de-zwaan';
