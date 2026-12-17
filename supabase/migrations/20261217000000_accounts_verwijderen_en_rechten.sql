-- Voer deze migratie uit nádat de bijbehorende code live staat: de oude code
-- schrijft nog in corso_photos.uploader_ip.

begin;

-- 1. corso_photos: geen IP-adres van de uploader meer bewaren ---------------
-- De kolom wordt nergens meer gebruikt; hiermee verdwijnen ook de bestaande
-- adressen (niet terug te draaien).
alter table corso_photos drop column if exists uploader_ip;

-- 2. Account verwijderen: meldingen blijven staan, zonder koppeling ---------
-- Zonder "on delete" weigerde de database het verwijderen van iedereen die
-- ooit een bloei- of partnermelding had gedaan.
alter table bloom_updates drop constraint if exists bloom_updates_created_by_fkey;
alter table bloom_updates add constraint bloom_updates_created_by_fkey
  foreign key (created_by) references auth.users(id) on delete set null;

alter table operational_updates drop constraint if exists operational_updates_created_by_fkey;
alter table operational_updates add constraint operational_updates_created_by_fkey
  foreign key (created_by) references auth.users(id) on delete set null;

-- 3. Samenvoegen na inloggen: ook de bloeimeldingen verhuizen ---------------
create or replace function merge_anonymous_user(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_from is null or p_to is null or p_from = p_to then
    return;
  end if;

  -- Dubbele opgeslagen items eerst weg, dan de rest overzetten
  delete from saved_items s
   where s.user_id = p_from
     and exists (select 1 from saved_items t
                  where t.user_id = p_to
                    and t.item_type = s.item_type
                    and t.item_id   = s.item_id);
  update saved_items     set user_id = p_to where user_id = p_from;

  update location_photos set user_id = p_to where user_id = p_from;

  -- unique (source, source_ref) blijft geldig: alleen de eigenaar verandert
  update entitlements    set user_id = p_to where user_id = p_from;

  update flower_finds    set user_id = p_to where user_id = p_from;

  update bloom_updates   set created_by = p_to where created_by = p_from;
end;
$$;

revoke all on function merge_anonymous_user(uuid, uuid) from public, anon, authenticated;
grant execute on function merge_anonymous_user(uuid, uuid) to service_role;

-- 4. homepage_picks: alleen lezen voor de app -------------------------------
-- Het adminpaneel schrijft met de service role en merkt hier niets van.
alter table homepage_picks enable row level security;

drop policy if exists "Iedereen mag homepage_picks lezen" on homepage_picks;
create policy "Iedereen mag homepage_picks lezen"
  on homepage_picks for select using (true);

revoke insert, update, delete, truncate on homepage_picks from anon, authenticated;

commit;

-- Controle: hoort 0 rijen te geven. Elke rij is een tabel die het verwijderen
-- van een account nog kan blokkeren.
select conrelid::regclass as tabel, conname
  from pg_constraint
 where contype = 'f'
   and confrelid = 'auth.users'::regclass
   and confdeltype in ('a', 'r');
