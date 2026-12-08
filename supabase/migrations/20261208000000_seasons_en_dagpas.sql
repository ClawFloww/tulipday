-- ============================================================
-- Seizoenen en dagpas
--
-- `seasons` is de enige plek voor de datums van het passeizoen. De
-- seizoenspas is geldig tot het einde van `ends_at` (Europe/Amsterdam);
-- verschuift de bloei, dan pas je alleen deze rij aan.
-- De bloeilogica (bloei melden, voorspelling, leegmaken op 1 juni) staat
-- hier los van en blijft februari t/m mei.
--
-- `entitlements` krijgt de dagpas: product 'day_pass' met een vaste
-- `valid_until` (23:59 Europe/Amsterdam op de dag van aankoop).
-- ============================================================


-- ── 1. seasons ──────────────────────────────────────────────────────────────

create table if not exists public.seasons (
  id         uuid    primary key default gen_random_uuid(),
  year       int     not null unique,
  starts_at  date    not null,
  ends_at    date    not null,
  is_active  boolean not null default false,
  check (ends_at >= starts_at)
);

-- Er kan maar één seizoen actief zijn (het seizoen dat verkocht wordt)
create unique index if not exists seasons_one_active_idx
  on public.seasons (is_active) where is_active;

alter table public.seasons enable row level security;

drop policy if exists "seasons_select_all" on public.seasons;
create policy "seasons_select_all" on public.seasons
  for select to anon, authenticated using (true);
-- Geen schrijf-policies: alleen de service role (admin/SQL Editor) wijzigt.

insert into public.seasons (year, starts_at, ends_at, is_active)
values (2027, '2027-03-18', '2027-05-09', true)
on conflict (year) do nothing;


-- ── 2. entitlements: dagpas ─────────────────────────────────────────────────

alter table public.entitlements
  add column if not exists valid_until timestamptz;

alter table public.entitlements
  drop constraint if exists entitlements_product_check;
alter table public.entitlements
  add constraint entitlements_product_check
  check (product in ('season_pass', 'day_pass'));

alter table public.entitlements
  drop constraint if exists entitlements_day_pass_valid_until;
alter table public.entitlements
  add constraint entitlements_day_pass_valid_until
  check (product <> 'day_pass' or valid_until is not null);


-- ── 3. Actieve pas van de ingelogde gebruiker ───────────────────────────────
-- Seizoenspas: voor het actieve seizoen, geldig tot het einde van ends_at.
-- Dagpas: geldig tot valid_until. Geeft de pas terug die het langst geldig is.
-- security invoker: de RLS op entitlements (alleen eigen rijen) blijft gelden.

create or replace function public.my_active_pass()
returns table (product text, valid_until timestamptz)
language sql
stable
security invoker
set search_path = public
as $$
  select p.product, p.valid_until
    from (
      select e.product,
             ((s.ends_at + 1)::timestamp at time zone 'Europe/Amsterdam') as valid_until
        from entitlements e
        join seasons s on s.year = e.season and s.is_active
       where e.user_id = auth.uid()
         and e.product = 'season_pass'
         and e.revoked_at is null
      union all
      select e.product, e.valid_until
        from entitlements e
       where e.user_id = auth.uid()
         and e.product = 'day_pass'
         and e.revoked_at is null
    ) p
   where p.valid_until > now()
   order by p.valid_until desc
   limit 1;
$$;

revoke all on function public.my_active_pass() from public, anon;
grant execute on function public.my_active_pass() to authenticated;
