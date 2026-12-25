-- Additive schema: does not alter existing Resale Studio tables.
create extension if not exists pgcrypto;

create table if not exists public.ri_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  monthly_revenue_goal numeric(12,2) not null default 3000,
  monthly_buy_budget numeric(12,2) not null default 300,
  currency text not null default 'EUR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ri_niche_research (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  niche_name text not null,
  category text,
  hypothesis text,
  evidence jsonb not null default '[]'::jsonb,
  source_notes text,
  confidence numeric(5,2),
  researched_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.ri_opportunity_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_label text not null,
  brand text,
  category text,
  purchase_price numeric(12,2) not null default 0,
  target_sale_price numeric(12,2) not null default 0,
  estimated_fees numeric(12,2) not null default 0,
  other_costs numeric(12,2) not null default 0,
  estimated_profit numeric(12,2) generated always as (target_sale_price - purchase_price - estimated_fees - other_costs) stored,
  currency text not null default 'EUR',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.ri_ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  insight_type text not null,
  title text not null,
  body text not null,
  source_refs jsonb not null default '[]'::jsonb,
  confidence numeric(5,2),
  model_label text,
  created_at timestamptz not null default now()
);

create table if not exists public.ri_integration_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_app text not null check (source_app in ('resale_studio','resale_bot_pro','resale_intelligent')),
  event_type text not null,
  external_event_id text not null,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  unique(user_id, source_app, external_event_id)
);

alter table public.ri_profiles enable row level security;
alter table public.ri_niche_research enable row level security;
alter table public.ri_opportunity_analyses enable row level security;
alter table public.ri_ai_insights enable row level security;
alter table public.ri_integration_events enable row level security;

create policy "ri_profiles_owner_all" on public.ri_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "ri_niches_owner_all" on public.ri_niche_research
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ri_opportunities_owner_all" on public.ri_opportunity_analyses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ri_insights_owner_read" on public.ri_ai_insights
  for select using (auth.uid() = user_id);
create policy "ri_events_owner_read" on public.ri_integration_events
  for select using (auth.uid() = user_id);

create index if not exists ri_niche_user_date_idx on public.ri_niche_research(user_id, researched_at desc);
create index if not exists ri_opportunity_user_date_idx on public.ri_opportunity_analyses(user_id, created_at desc);
create index if not exists ri_insights_user_date_idx on public.ri_ai_insights(user_id, created_at desc);
create index if not exists ri_events_user_date_idx on public.ri_integration_events(user_id, occurred_at desc);
