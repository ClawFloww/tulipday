-- ============================================================
-- Bloeistatus schuift automatisch door
-- ============================================================
-- Een bollenveld bloeit maar kort. Zonder nieuwe melding blijft een status
-- anders weken staan. Elke nacht schuift de status één stap op als de
-- laatste regel in bloom_updates voor dat veld ouder is dan:
--
--   early    → blooming   na 5 dagen
--   blooming → peak       na 4 dagen
--   peak     → ending     na 5 dagen
--   ending   → (leeg)     na 7 dagen
--
-- • Elke melding (gebruiker, partner, admin) zet de klok voor dat veld op nul.
-- • Een automatische stap wordt gelogd met source = 'system'; daarmee start
--   ook de klok voor de volgende stap. Leegmaken wordt niet gelogd
--   (bloom_updates.phase mag niet leeg zijn).
-- • Heeft een veld een status maar nog geen enkele regel in bloom_updates
--   (oude data), dan krijgt het nu een startregel en telt het vanaf vandaag.
-- • Draait dagelijks om 04:00 UTC via pg_cron. Handmatig:
--     select public.advance_bloom_status();

create extension if not exists pg_cron;

-- 'system' toestaan als bron
alter table bloom_updates drop constraint if exists bloom_updates_source_check;
alter table bloom_updates add constraint bloom_updates_source_check
  check (source in ('partner', 'user', 'admin', 'system'));

create or replace function public.advance_bloom_status()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  -- Startregel voor statussen zonder geschiedenis
  insert into bloom_updates (location_id, phase, source)
  select l.id,
         case l.bloom_status
           when 'early'    then 'first_buds'::bloom_phase
           when 'blooming' then 'starting'::bloom_phase
           when 'peak'     then 'peak'::bloom_phase
           when 'ending'   then 'fading'::bloom_phase
         end,
         'system'
    from locations l
   where l.bloom_status in ('early', 'blooming', 'peak', 'ending')
     and not exists (select 1 from bloom_updates b where b.location_id = l.id);

  with latest as (
    select location_id, max(created_at) as at
      from bloom_updates
     group by location_id
  ),
  due as (
    select l.id,
           case l.bloom_status
             when 'early'    then 'blooming'
             when 'blooming' then 'peak'
             when 'peak'     then 'ending'
             when 'ending'   then null
           end as next_status
      from locations l
      join latest u on u.location_id = l.id
     where l.bloom_status in ('early', 'blooming', 'peak', 'ending')
       and u.at < now() - case l.bloom_status
                            when 'early'    then interval '5 days'
                            when 'blooming' then interval '4 days'
                            when 'peak'     then interval '5 days'
                            when 'ending'   then interval '7 days'
                          end
  ),
  moved as (
    update locations l
       set bloom_status = d.next_status
      from due d
     where l.id = d.id
    returning l.id, d.next_status
  ),
  logged as (
    insert into bloom_updates (location_id, phase, source)
    select id,
           case next_status
             when 'blooming' then 'starting'::bloom_phase
             when 'peak'     then 'peak'::bloom_phase
             when 'ending'   then 'fading'::bloom_phase
           end,
           'system'
      from moved
     where next_status is not null
    returning 1
  )
  select count(*) into v_count from moved;

  return v_count;
end;
$$;

-- Alleen voor beheer en de cron-taak, niet voor de app
revoke all on function public.advance_bloom_status() from public, anon, authenticated;

-- Dagelijks om 04:00 UTC (na de jaarlijkse opschoning van 03:00 op 1 juni)
select cron.unschedule(jobid) from cron.job where jobname = 'bloeistatus-automatisch-verder';
select cron.schedule(
  'bloeistatus-automatisch-verder',
  '0 4 * * *',
  $$select public.advance_bloom_status()$$
);
