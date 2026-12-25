create table if not exists public.resale_search_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null,
  keywords text not null,
  max_price numeric not null default 300,
  min_profit numeric not null default 15,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists resale_search_profiles_user_active_idx
  on public.resale_search_profiles (user_id, active);
grant select, insert, update, delete on public.resale_search_profiles to service_role;

alter table public.resale_search_profiles enable row level security;

drop policy if exists "Users can manage their own resale search profiles" on public.resale_search_profiles;
create policy "Users can manage their own resale search profiles"
  on public.resale_search_profiles
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.resale_search_profiles to authenticated, service_role;
