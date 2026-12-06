-- ============================================================
-- Bloeivoorspelling per bloemenveld
-- ============================================================
-- Eén regel per veld met de verwachte piekdatum, het piekvenster en de
-- betrouwbaarheid (low / medium / high). De tabel wordt dagelijks in het
-- seizoen (februari t/m mei) gevuld door de Vercel-route
-- /api/cron/bloom-forecast met de service-role-sleutel. De app leest alleen.

create table if not exists bloom_forecasts (
  location_id  uuid primary key references locations(id) on delete cascade,
  peak_date    date not null,
  window_start date not null,
  window_end   date not null,
  confidence   text not null check (confidence in ('low', 'medium', 'high')),
  updated_at   timestamptz not null default now()
);

alter table bloom_forecasts enable row level security;

drop policy if exists "bloom_forecasts leesbaar" on bloom_forecasts;
create policy "bloom_forecasts leesbaar" on bloom_forecasts
  for select to anon, authenticated using (true);

-- Schrijven alleen via de service role (die omzeilt RLS); geen andere policies.
grant select on bloom_forecasts to anon, authenticated;
