-- Admin-inlog via een e-maillink (Supabase Auth) in plaats van een gedeeld
-- wachtwoord. Alleen adressen in deze tabel krijgen een admin-sessie; de
-- check gebeurt server-side met de service role (lib/adminAuth.ts).
--
-- Geen policies: anon en ingelogde gebruikers kunnen de tabel niet lezen.

create table if not exists public.admins (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Voeg je eigen adres toe (kleine letters). Haal de streepjes weg en vul in:
-- insert into public.admins (email) values ('jouw-adres@voorbeeld.nl') on conflict do nothing;
