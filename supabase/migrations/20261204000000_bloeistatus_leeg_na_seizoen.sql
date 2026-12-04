-- ============================================================
-- Bloeistatus leegmaken na het seizoen
-- ============================================================
-- Na het bollenseizoen (maart – half mei) blijven oude statussen anders
-- het hele jaar staan: dan toont de app "In bloei" in december en meldt de
-- dagplanner nooit dat het buiten het seizoen is.
--
--   • clear_bloom_status(): zet locations.bloom_status op NULL
--   • nu één keer uitvoeren
--   • daarna elk jaar op 1 juni om 03:00 UTC via pg_cron
--
-- De geschiedenis in bloom_updates blijft staan (logboek met tijdstempels).
-- Vereist de extensie pg_cron (Database → Extensions). Een gepauzeerd
-- gratis project slaat de jaarlijkse run over; voer dan na het herstarten
-- handmatig uit: select public.clear_bloom_status();

create extension if not exists pg_cron;

create or replace function public.clear_bloom_status()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update locations set bloom_status = null where bloom_status is not null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Alleen voor beheer en de cron-taak, niet voor de app
revoke all on function public.clear_bloom_status() from public, anon, authenticated;

-- Nu leegmaken (geeft het aantal gewijzigde locaties terug)
select public.clear_bloom_status();

-- Jaarlijks op 1 juni; eerst een eventuele oude versie van de taak weghalen
select cron.unschedule(jobid) from cron.job where jobname = 'bloeistatus-leeg-na-seizoen';
select cron.schedule(
  'bloeistatus-leeg-na-seizoen',
  '0 3 1 6 *',
  $$select public.clear_bloom_status()$$
);
