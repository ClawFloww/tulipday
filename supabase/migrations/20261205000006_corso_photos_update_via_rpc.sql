-- corso_photos: geen open UPDATE meer voor anon/authenticated.
--
-- De policies "corso_update" en "update corso photos" (USING true) lieten
-- iedereen met de publieke anon-key elke kolom wijzigen, ook `status`
-- (moderatie omzeilen). Ze bestonden alleen voor likes en meldingen in de
-- corso-feed; die lopen nu via twee functies die precies één ding doen.
-- Moderatie gaat via de admin (service role, die RLS omzeilt).

-- Migratie 20260420000000 (likes/meldingen) is in productie nooit gedraaid:
-- de kolommen ontbreken. Zet ze hier neer, zodat deze migratie zelfstandig werkt.
-- (user_id staat in de select van useCorsoPhotos, dus die hoort er ook bij.)
alter table corso_photos
  add column if not exists user_id     text,
  add column if not exists likes       int     not null default 0,
  add column if not exists is_reported boolean not null default false;

-- Gemelde foto's ook voor anderen verbergen (anders doet melden niets).
drop policy if exists "corso_select_approved" on corso_photos;
drop policy if exists "read approved photos"  on corso_photos;
create policy "read approved photos" on corso_photos
  for select using (status = 'approved' and is_reported = false);

drop policy if exists "corso_update"        on corso_photos;
drop policy if exists "update corso photos" on corso_photos;

-- Like: +1, alleen op zichtbare foto's. Atomisch, dus geen verloren likes.
create or replace function public.like_corso_photo(p_id uuid)
returns integer
language sql
security definer
set search_path = public
as $$
  update corso_photos
     set likes = coalesce(likes, 0) + 1
   where id = p_id
     and status = 'approved'
     and is_reported = false
  returning likes;
$$;

-- Melden: verbergt de foto uit de feed (is_reported = true).
create or replace function public.report_corso_photo(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update corso_photos
     set is_reported = true
   where id = p_id
     and status = 'approved';
$$;

revoke all on function public.like_corso_photo(uuid)   from public;
revoke all on function public.report_corso_photo(uuid) from public;
grant execute on function public.like_corso_photo(uuid)   to anon, authenticated;
grant execute on function public.report_corso_photo(uuid) to anon, authenticated;
