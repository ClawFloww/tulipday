-- Google-reviews op de locatiepagina (alleen attracties en horeca).
-- Volgens de voorwaarden van Google Maps Platform mogen we alleen de place ID
-- bewaren; score, aantal en reviewteksten haalt /api/reviews bij elke weergave
-- live op en worden nergens opgeslagen.
-- Leeg = de route handler zoekt de plek op naam en coördinaten. Vul dit veld
-- alleen in om een verkeerde koppeling te corrigeren.

alter table public.locations
  add column if not exists google_place_id text
  check (google_place_id is null or google_place_id ~ '^[A-Za-z0-9_-]+$');
