-- ============================================================
-- Bloei melden alleen in het seizoen (februari t/m mei)
-- ============================================================
-- Na 1 juni maakt clear_bloom_status() alle bloeistatussen leeg. Daarna
-- mag één melding van een gebruiker het seizoen niet weer "aanzetten":
-- de dagplanner leidt het seizoen af uit de bloeistatus van de velden.
--
-- report_bloom geeft buiten februari t/m mei (tijdzone Amsterdam)
-- 'off_season' terug en wijzigt niets. Verder ongewijzigd t.o.v.
-- 20261124000000_report_bloom.sql. De app verbergt de meldknop in die
-- maanden ook (isBloomSeason in lib/bloomStatus.ts).

create or replace function public.report_bloom(p_location_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_phase bloom_phase;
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

  if extract(month from now() at time zone 'Europe/Amsterdam') not between 2 and 5 then
    return 'off_season';
  end if;

  if not exists (
    select 1 from locations
    where id = p_location_id and is_active and category = 'flower_field'
  ) then
    raise exception 'unknown_location' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from bloom_updates
    where source = 'user' and created_by = v_user and location_id = p_location_id
      and created_at > now() - interval '10 minutes'
  ) or (
    select count(*) from bloom_updates
    where source = 'user' and created_by = v_user
      and created_at > now() - interval '1 hour'
  ) >= 30 then
    return 'too_often';
  end if;

  insert into bloom_updates (location_id, phase, source, created_by)
  values (p_location_id, v_phase, 'user', v_user);

  update locations set bloom_status = p_status where id = p_location_id;
  return 'ok';
end;
$$;

revoke all on function public.report_bloom(uuid, text) from public, anon;
grant execute on function public.report_bloom(uuid, text) to authenticated;
