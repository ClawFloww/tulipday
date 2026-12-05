-- location_photos: foto's melden (DSA-meldknop) en de leesregels dichtzetten.
--
-- 1. Melden: report_location_photo() zet is_reported = true met een reden.
--    Een gemelde foto verdwijnt meteen voor iedereen, tot de beheerder hem in
--    de Foto's-tab terugzet of afwijst (zelfde aanpak als report_corso_photo).
-- 2. De policy "Sessions can read own photos" (USING true) liet iedereen met
--    de publieke anon-key ook wachtende en afgewezen foto's lezen. Weg; de app
--    leest alleen goedgekeurde foto's en de beheerder gebruikt de service role.
-- 3. De insert-policy (WITH CHECK true) liet een foto meteen als 'approved'
--    invoegen, langs de moderatie heen. Nu alleen 'pending' en ongemeld.

alter table location_photos
  add column if not exists is_reported   boolean     not null default false,
  add column if not exists report_reason text,
  add column if not exists reported_at   timestamptz;

drop policy if exists "Sessions can read own photos" on location_photos;

drop policy if exists "Public read approved photos" on location_photos;
create policy "Public read approved photos" on location_photos
  for select using (status = 'approved' and is_reported = false);

drop policy if exists "Sessions can upload photos" on location_photos;
create policy "Sessions can upload photos" on location_photos
  for insert with check (
    status = 'pending'
    and is_reported = false
    and approved_at is null
    and approved_by is null
    and (user_id is null or user_id = auth.uid())
  );

create or replace function public.report_location_photo(p_id uuid, p_reason text)
returns void
language sql
security definer
set search_path = public
as $$
  update location_photos
     set is_reported   = true,
         report_reason = p_reason,
         reported_at   = now()
   where id = p_id
     and status = 'approved'
     and is_reported = false
     and p_reason in ('inappropriate', 'privacy', 'copyright', 'wrong_place');
$$;

revoke all on function public.report_location_photo(uuid, text) from public;
grant execute on function public.report_location_photo(uuid, text) to anon, authenticated;
