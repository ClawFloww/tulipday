-- ============================================================
-- Bloemenscanner: daglimiet per gebruiker
-- ============================================================
-- De API-route /api/flower-scan (service role) roept log_flower_scan(user)
-- aan vóór elke herkenning, voor elke gebruiker (ook anonieme app-accounts):
--   • max. 10 scans per gebruiker per 24 uur → 'too_many_scans'
--   • anders wordt de scan geteld → 'ok'
-- We bewaren alleen wie en wanneer, nooit de foto. Rijen ouder dan
-- 2 dagen worden elke nacht gewist.

create table if not exists public.flower_scans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists flower_scans_user_created_idx
  on public.flower_scans (user_id, created_at);

-- RLS aan zonder policies: clients kunnen niets lezen of schrijven,
-- alleen via de functie hieronder.
alter table public.flower_scans enable row level security;

create or replace function public.log_flower_scan(p_user uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := p_user;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if (
    select count(*) from flower_scans
    where user_id = v_user and created_at > now() - interval '24 hours'
  ) >= 10 then
    return 'too_many_scans';
  end if;

  insert into flower_scans (user_id) values (v_user);
  return 'ok';
end;
$$;

-- Alleen de server (service role) mag tellen; clients niet.
revoke all on function public.log_flower_scan(uuid) from public, anon, authenticated;
grant execute on function public.log_flower_scan(uuid) to service_role;

-- Elke nacht oude tellingen wissen; eerst een eventuele oude versie weghalen
select cron.unschedule(jobid) from cron.job where jobname = 'flower-scans-opruimen';
select cron.schedule(
  'flower-scans-opruimen',
  '15 3 * * *',
  $$delete from public.flower_scans where created_at < now() - interval '2 days'$$
);
