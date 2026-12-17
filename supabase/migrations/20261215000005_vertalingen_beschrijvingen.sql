-- ============================================================
-- Vertaalde beschrijvingen van locaties en routes
-- ============================================================
-- Nederlands staat in locations en routes zelf; hier staan de andere vijf
-- talen. Ontbreekt een rij of een veld, dan toont de app het Nederlands
-- (lib/contentTranslations.ts). De teksten zelf volgen per taal in
-- 20261215000006 t/m 20261215000010.

create table if not exists location_translations (
  location_id       uuid not null references locations(id) on delete cascade,
  locale            text not null check (locale in ('en', 'de', 'fr', 'es', 'zh')),
  short_description text,
  full_description  text,
  parking_info      text,
  best_visit_time   text,
  primary key (location_id, locale)
);

create table if not exists route_translations (
  route_id    uuid not null references routes(id) on delete cascade,
  locale      text not null check (locale in ('en', 'de', 'fr', 'es', 'zh')),
  description text,
  primary key (route_id, locale)
);

alter table location_translations enable row level security;
alter table route_translations    enable row level security;

drop policy if exists "location_translations leesbaar" on location_translations;
create policy "location_translations leesbaar" on location_translations
  for select to anon, authenticated using (true);

drop policy if exists "route_translations leesbaar" on route_translations;
create policy "route_translations leesbaar" on route_translations
  for select to anon, authenticated using (true);

-- Schrijven alleen via de service role (die omzeilt RLS); geen andere policies.
grant select on location_translations, route_translations to anon, authenticated;

-- ── Nederlandse tekst gewijzigd → oude vertaling vervalt ─────────────────────
-- Zo staat er nooit een vertaling die iets anders zegt dan het Nederlands.
-- security definer: ook als een partner zijn eigen tekst aanpast.
create or replace function clear_location_translations()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update location_translations set
    short_description = case when new.short_description is distinct from old.short_description then null else short_description end,
    full_description  = case when new.full_description  is distinct from old.full_description  then null else full_description  end,
    parking_info      = case when new.parking_info      is distinct from old.parking_info      then null else parking_info      end,
    best_visit_time   = case when new.best_visit_time   is distinct from old.best_visit_time   then null else best_visit_time   end
  where location_id = new.id;
  return null;
end;
$$;

drop trigger if exists locations_clear_translations on locations;
create trigger locations_clear_translations
  after update on locations
  for each row
  when (
    new.short_description is distinct from old.short_description
    or new.full_description is distinct from old.full_description
    or new.parking_info is distinct from old.parking_info
    or new.best_visit_time is distinct from old.best_visit_time
  )
  execute function clear_location_translations();

create or replace function clear_route_translations()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update route_translations set description = null where route_id = new.id;
  return null;
end;
$$;

drop trigger if exists routes_clear_translations on routes;
create trigger routes_clear_translations
  after update on routes
  for each row
  when (new.description is distinct from old.description)
  execute function clear_route_translations();
