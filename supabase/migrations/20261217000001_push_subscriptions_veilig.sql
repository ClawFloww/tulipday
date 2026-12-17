-- Pushabonnementen. Vervangt 20260419000002, die nooit is uitgevoerd: daarin kon
-- iedereen rechtstreeks rijen toevoegen. Nu kan alleen de server erbij
-- (service role, via app/api/push/subscribe en app/api/push/send).

create table if not exists public.push_subscriptions (
  id           uuid        primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  endpoint     text        not null unique,
  subscription jsonb       not null,
  locale       text        not null default 'nl'
);

create index if not exists push_subscriptions_created_at_idx
  on public.push_subscriptions (created_at);

alter table public.push_subscriptions enable row level security;
drop policy if exists "push_insert" on public.push_subscriptions;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;

-- Controle: verwacht rls = true en regels = 0
select c.relrowsecurity as rls,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = 'push_subscriptions') as regels
from pg_class c
where c.oid = 'public.push_subscriptions'::regclass;
