-- ============================================================
-- Partners melden bloei via partner_report_bloom
-- ============================================================
-- Tot nu toe schreef het partnerportaal rechtstreeks in bloom_updates.
-- Daardoor:
--   • veranderde locations.bloom_status niet (kaart, swipe en planner
--     bleven de oude status tonen), terwijl de regel wél de klok van
--     advance_bloom_status op nul zette;
--   • controleerde RLS alleen partner_location_id, niet of location_id
--     daarbij hoorde, en ook source niet;
--   • kon een partner buiten het seizoen en onbeperkt vaak melden;
--   • kon een gedeactiveerde partner (partners.active = false) gewoon
--     doorgaan.
--
-- Nu loopt een partnermelding, net als bij gebruikers (report_bloom), via
-- één functie die alles controleert en locations.bloom_status bijwerkt.
-- De directe insert-policy op bloom_updates verdwijnt.
--
-- partner_report_bloom(p_partner_location_id, p_status, p_notes)
--   p_status: early | blooming | peak | ending (zelfde set als de app)
--   geeft terug: 'ok' | 'off_season' | 'too_often'

create or replace function public.partner_report_bloom(
  p_partner_location_id uuid,
  p_status              text,
  p_notes               text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user     uuid := auth.uid();
  v_location uuid;
  v_phase    bloom_phase;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  v_phase := case p_status
    when 'early'    then 'first_buds'::bloom_phase
    when 'blooming' then 'starting'::bloom_phase
    when 'peak'     then 'peak'::bloom_phase
    when 'ending'   then 'fading'::bloom_phase
  end;
  if v_phase is null then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  -- Eigen bollenveld van een actieve partner; location_id komt uit de
  -- koppeling, nooit van de client.
  select pl.location_id into v_location
    from partner_locations pl
    join partner_users pu on pu.partner_id = pl.partner_id
    join partners      p  on p.id          = pl.partner_id
   where pl.id = p_partner_location_id
     and pl.category = 'bollenveld'
     and pu.user_id = v_user
     and p.active;
  if v_location is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if extract(month from now() at time zone 'Europe/Amsterdam') not between 2 and 5 then
    return 'off_season';
  end if;

  -- Eén melding per veld per 10 minuten (voorkomt dubbel tikken en spam)
  if exists (
    select 1 from bloom_updates
     where source = 'partner'
       and partner_location_id = p_partner_location_id
       and created_at > now() - interval '10 minutes'
  ) then
    return 'too_often';
  end if;

  insert into bloom_updates (partner_location_id, location_id, phase, notes, source, created_by)
  values (p_partner_location_id, v_location, v_phase, left(nullif(trim(p_notes), ''), 100), 'partner', v_user);

  update locations set bloom_status = p_status where id = v_location;
  return 'ok';
end;
$$;

revoke all on function public.partner_report_bloom(uuid, text, text) from public, anon;
grant execute on function public.partner_report_bloom(uuid, text, text) to authenticated;

-- Geen directe inserts meer door partners
drop policy if exists "bloom_updates_insert_own" on bloom_updates;

-- Operationele updates alleen voor actieve partners
drop policy if exists "operational_updates_insert_own" on operational_updates;
create policy "operational_updates_insert_own"
on operational_updates for insert
to authenticated
with check (
  created_by = auth.uid()
  and partner_location_id in (
    select pl.id
      from partner_locations pl
      join partner_users pu on pu.partner_id = pl.partner_id
      join partners      p  on p.id          = pl.partner_id
     where pu.user_id = auth.uid()
       and p.active
  )
);
