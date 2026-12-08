-- ============================================================
-- Partnerpakketten per seizoen (verdienmodel fase 2)
-- ============================================================
-- Partners betalen per seizoen voor Basis (€149), Plus (€349) of
-- Premium (€699), per factuur buiten de app. Founding partners krijgen
-- in 2027 50% korting. De app toont de extra's alleen zolang een pakket
-- betaald is en vandaag binnen de looptijd valt; dat bepaalt de view
-- partner_listings op datum, dus verlopen pakketten verdwijnen vanzelf.
--
-- Schrijven: alleen de service role (admin-server-actions, route handler
-- /api/partner/offer). Partners lezen via RLS alleen hun eigen pakketten.

-- 1. Pakketten -------------------------------------------------------------
create table public.partner_subscriptions (
  id               uuid primary key default gen_random_uuid(),
  partner_id       uuid not null references public.partners(id) on delete cascade,
  season_id        uuid not null references public.seasons(id) on delete restrict,
  tier             text not null check (tier in ('basis', 'plus', 'premium')),
  list_price_cents integer not null check (list_price_cents >= 0),
  discount_percent integer not null default 0 check (discount_percent between 0 and 100),
  amount_cents     integer generated always as
                     (round(list_price_cents * (100 - discount_percent) / 100.0)::integer) stored,
  is_founding      boolean not null default false,
  paid_at          timestamptz,
  starts_at        date not null,
  ends_at          date not null,
  invoice_ref      text,
  created_at       timestamptz not null default now(),
  unique (partner_id, season_id),
  check (ends_at >= starts_at)
);

create index partner_subscriptions_partner_idx on public.partner_subscriptions (partner_id);

alter table public.partner_subscriptions enable row level security;

create policy "partner_subscriptions_read_own"
  on public.partner_subscriptions
  for select
  to authenticated
  using (
    partner_id in (
      select pu.partner_id from public.partner_users pu where pu.user_id = (select auth.uid())
    )
  );
-- Bewust geen insert/update/delete-policies: alleen de service role schrijft.

-- 2. Aanbieding (Premium) ----------------------------------------------------
alter table public.partners
  add column offer_text text check (offer_text is null or char_length(offer_text) <= 140);

-- 3. Wat de app mag zien -----------------------------------------------------
-- Draait met de rechten van de eigenaar (geen security_invoker), zodat anon
-- alleen deze kolommen ziet en niets van partners of facturen.
create view public.partner_listings as
select distinct on (pl.location_id)
  pl.location_id,
  s.tier,
  case when s.tier = 'premium' then nullif(trim(p.offer_text), '') end as offer_text
from public.partner_subscriptions s
join public.partners          p  on p.id = s.partner_id
join public.partner_locations pl on pl.partner_id = s.partner_id
where p.active
  and s.paid_at is not null
  and (now() at time zone 'Europe/Amsterdam')::date between s.starts_at and s.ends_at
order by pl.location_id,
         case s.tier when 'premium' then 3 when 'plus' then 2 else 1 end desc;

grant select on public.partner_listings to anon, authenticated;

-- 4. Oude tier-kolom (alleen een label in admin) --------------------------------
alter table public.partners drop column if exists tier;
