-- ============================================================
-- Mijn bloemen: elke herkende bloem uit de scanner
--
-- Per vondst alleen de soort, de naam, het tijdstip en eventueel het veld
-- waar je stond. Geen foto's (die blijven op het toestel) en geen exacte
-- locatie. Verdwijnt met het account (on delete cascade).
-- ============================================================

create table if not exists flower_finds (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  bulb_key    text check (bulb_key in (
                'tulip', 'hyacinth', 'daffodil', 'crocus', 'muscari', 'iris',
                'fritillaria', 'allium', 'lily', 'dahlia', 'anemone')),
  common_name text not null check (char_length(common_name) between 1 and 80),
  location_id uuid references locations (id) on delete set null,
  found_at    timestamptz not null default now()
);

create index if not exists flower_finds_user_idx on flower_finds (user_id, found_at);

alter table flower_finds enable row level security;

drop policy if exists "flower_finds_select_own" on flower_finds;
drop policy if exists "flower_finds_insert_own" on flower_finds;
drop policy if exists "flower_finds_delete_own" on flower_finds;

create policy "flower_finds_select_own" on flower_finds
  for select using (auth.uid() = user_id);
create policy "flower_finds_insert_own" on flower_finds
  for insert with check (auth.uid() = user_id);
create policy "flower_finds_delete_own" on flower_finds
  for delete using (auth.uid() = user_id);

-- Anoniem account samenvoegen: vondsten verhuizen nu ook mee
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
end;
$$;

revoke all on function merge_anonymous_user(uuid, uuid) from public, anon, authenticated;
grant execute on function merge_anonymous_user(uuid, uuid) to service_role;
