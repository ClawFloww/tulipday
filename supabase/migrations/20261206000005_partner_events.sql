-- ============================================================
-- Partner-events: anonieme tellingen voor het partnerportaal
-- ============================================================
-- Partners zien in het portaal hoe vaak bezoekers hun plek zagen, erop
-- tikten en er een route naartoe startten. Alles anoniem: geen gebruikers-
-- of sessie-ID, geen IP, en de tijd alleen op het hele uur (zo is een rij
-- niet via het tijdstip aan page_events te koppelen). Partners lezen
-- alleen dagtotalen via partner_stats.
--
-- De app kent geen partner-ID's, alleen locaties. Daarom krijgt
-- track_partner_event een location_id en zoekt de functie zelf de
-- (actieve) partner(s) erbij via partner_locations.
--
-- track_partner_event(p_location_id, p_event_type, p_cta, p_source)
--   anon + authenticated; onbekende of niet-partnerlocatie → niets
-- partner_stats(p_partner_id, p_from, p_to)
--   authenticated; RLS zorgt dat een partner alleen eigen cijfers ziet
-- partner_tracked_locations (view)
--   location_id's van actieve partners, zodat de app alleen voor die
--   plekken iets verstuurt

-- 1. Event-types ----------------------------------------------------------
create type public.partner_event_type as enum (
  'card_viewed',      -- plek kwam in beeld (veegkaart, kaart-popup, lijst)
  'cta_clicked',      -- tik op Website of Navigeer
  'route_started',    -- navigatie gestart naar of langs de plek
  'shown_on_route'    -- plek getoond als stop in een gegenereerde dagplanning
);

-- 2. Tabel: géén gebruikers-ID, géén IP, alleen wat/waar/wanneer --------
create table public.partner_events (
  id          bigint generated always as identity primary key,
  partner_id  uuid not null references public.partners(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  event_type  public.partner_event_type not null,
  cta         text check (cta in ('call', 'website', 'reserve', 'directions')),
  source      text check (source in ('swipe', 'map', 'route', 'list', 'detail')),
  created_at  timestamptz not null default date_trunc('hour', now()),
  constraint partner_events_cta_only_for_click check ((event_type = 'cta_clicked') = (cta is not null))
);

create index partner_events_partner_time_idx
  on public.partner_events (partner_id, created_at desc);

-- 3. RLS: niemand schrijft direct; partners lezen alleen hun eigen rijen --
alter table public.partner_events enable row level security;

create policy "partner_events_read_own"
  on public.partner_events
  for select
  to authenticated
  using (
    partner_id in (
      select pu.partner_id
        from public.partner_users pu
       where pu.user_id = (select auth.uid())
    )
  );
-- Bewust GEEN insert/update/delete-policies: schrijven gaat alleen via de functie.

-- 4. Welke plekken horen bij een actieve partner (voor de app) -----------
-- Bevat alleen location_id's; welke partner erachter zit blijft verborgen.
create view public.partner_tracked_locations as
select distinct pl.location_id
  from public.partner_locations pl
  join public.partners p on p.id = pl.partner_id
 where p.active;

grant select on public.partner_tracked_locations to anon, authenticated;

-- 5. Schrijven: via RPC, ook voor anonieme app-gebruikers ---------------
create or replace function public.track_partner_event(
  p_location_id uuid,
  p_event_type  public.partner_event_type,
  p_cta         text default null,
  p_source      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cta    text := case when p_event_type = 'cta_clicked' then p_cta end;
  v_source text := case when p_source in ('swipe', 'map', 'route', 'list', 'detail') then p_source end;
begin
  -- Klik zonder (geldige) knop: stil negeren in plaats van een fout naar de app
  if p_event_type = 'cta_clicked'
     and (v_cta is null or v_cta not in ('call', 'website', 'reserve', 'directions')) then
    return;
  end if;

  -- Eén rij per actieve partner van deze plek; geen partner → niets
  insert into public.partner_events (partner_id, location_id, event_type, cta, source)
  select pl.partner_id, pl.location_id, p_event_type, v_cta, v_source
    from public.partner_locations pl
    join public.partners p on p.id = pl.partner_id
   where pl.location_id = p_location_id
     and p.active;
end;
$$;

revoke all on function public.track_partner_event(uuid, public.partner_event_type, text, text) from public;
grant execute on function public.track_partner_event(uuid, public.partner_event_type, text, text) to anon, authenticated;

-- 6. Lezen: dagtotalen voor het portaal (RLS bepaalt wat je mag zien) ----
create or replace function public.partner_stats(
  p_partner_id uuid,
  p_from       date,
  p_to         date
)
returns table (
  day             date,
  card_views      bigint,
  cta_clicks      bigint,
  routes_started  bigint,
  shown_on_route  bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (e.created_at at time zone 'Europe/Amsterdam')::date as day,
    count(*) filter (where e.event_type = 'card_viewed')    as card_views,
    count(*) filter (where e.event_type = 'cta_clicked')    as cta_clicks,
    count(*) filter (where e.event_type = 'route_started')  as routes_started,
    count(*) filter (where e.event_type = 'shown_on_route') as shown_on_route
  from public.partner_events e
  where e.partner_id = p_partner_id
    and e.created_at >= (p_from::timestamp at time zone 'Europe/Amsterdam')
    and e.created_at <  ((p_to + 1)::timestamp at time zone 'Europe/Amsterdam')
  group by 1
  order by 1;
$$;

revoke all on function public.partner_stats(uuid, date, date) from public, anon;
grant execute on function public.partner_stats(uuid, date, date) to authenticated;
