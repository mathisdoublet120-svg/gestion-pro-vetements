-- Resale Bot Pro: opportunités enregistrées par le scanner.
-- À exécuter une seule fois dans Supabase SQL Editor.
create table if not exists public.resale_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  platform text not null default 'Non précisée',
  purchase_price numeric(10,2) not null default 0,
  resale_estimate numeric(10,2) not null default 0,
  fees numeric(10,2) not null default 0,
  profit numeric(10,2) not null default 0,
  margin numeric(7,2) not null default 0,
  score integer not null default 0 check (score between 0 and 100),
  recommendation text not null default 'À analyser',
  listing_url text,
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists resale_opportunities_user_created_idx
  on public.resale_opportunities (user_id, created_at desc);

alter table public.resale_opportunities enable row level security;

drop policy if exists "Users can read their own resale opportunities" on public.resale_opportunities;
create policy "Users can read their own resale opportunities"
  on public.resale_opportunities
  for select
  to authenticated
  using (auth.uid() = user_id);

grant select on public.resale_opportunities to authenticated;

-- Compatibilité avec les installations où la table existait déjà.
alter table public.resale_opportunities add column if not exists image_url text;
grant select, insert, update, delete on public.resale_opportunities to service_role;
