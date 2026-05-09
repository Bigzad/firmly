-- Firmly — Initial Database Schema
-- Run this in your Supabase SQL Editor or via supabase db push

-- ─── Extensions ───────────────────────────────────────────────────────────────

create extension if not exists "uuid-ossp";

-- ─── user_profiles ────────────────────────────────────────────────────────────

create table if not exists public.user_profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  primary_gig text not null default 'designer',
  secondary_gig text,
  tertiary_gig text,
  preferred_tone text not null default 'balanced',
  preferred_length text not null default 'medium',
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create policy "Users can view own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = id);

-- ─── user_policies ────────────────────────────────────────────────────────────

create table if not exists public.user_policies (
  id uuid references auth.users(id) on delete cascade primary key,
  revision_policy text,
  scope_policy text,
  payment_policy text,
  relationship_priority text,
  updated_at timestamptz not null default now()
);

alter table public.user_policies enable row level security;

create policy "Users can view own policies"
  on public.user_policies for select
  using (auth.uid() = id);

create policy "Users can insert own policies"
  on public.user_policies for insert
  with check (auth.uid() = id);

create policy "Users can update own policies"
  on public.user_policies for update
  using (auth.uid() = id);

-- ─── subscriptions ────────────────────────────────────────────────────────────

create table if not exists public.subscriptions (
  id uuid references auth.users(id) on delete cascade primary key,
  plan text not null default 'free',
  credits_remaining int not null default 10,
  stripe_customer_id text,
  stripe_subscription_id text,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Users can view own subscription"
  on public.subscriptions for select
  using (auth.uid() = id);

create policy "Service role can manage subscriptions"
  on public.subscriptions for all
  using (true);

-- ─── credits_ledger ───────────────────────────────────────────────────────────

create table if not exists public.credits_ledger (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  delta int not null,
  operation text not null,
  reference_id uuid,
  balance_after int not null,
  created_at timestamptz not null default now()
);

alter table public.credits_ledger enable row level security;

create policy "Users can view own ledger"
  on public.credits_ledger for select
  using (auth.uid() = user_id);

create policy "Service role can insert ledger"
  on public.credits_ledger for insert
  with check (true);

create index credits_ledger_user_idx on public.credits_ledger (user_id, created_at desc);

-- ─── generations ─────────────────────────────────────────────────────────────

create table if not exists public.generations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  client_message text not null,
  goal text not null,
  tone text not null,
  length text not null,
  profession text not null,
  fact_toggles jsonb not null default '{}',
  custom_detail text,
  scenario_classification jsonb,
  global_notes jsonb,
  credits_used int not null default 1,
  created_at timestamptz not null default now()
);

alter table public.generations enable row level security;

create policy "Users can view own generations"
  on public.generations for select
  using (auth.uid() = user_id);

create policy "Users can insert own generations"
  on public.generations for insert
  with check (auth.uid() = user_id);

create index generations_user_idx on public.generations (user_id, created_at desc);

-- ─── generation_variants ─────────────────────────────────────────────────────

create table if not exists public.generation_variants (
  id uuid default gen_random_uuid() primary key,
  generation_id uuid references public.generations(id) on delete cascade not null,
  tone_variant text not null,
  response_text text not null,
  strategy_summary text,
  compliance_flags jsonb,
  selected boolean not null default false,
  copied boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.generation_variants enable row level security;

create policy "Users can view own generation variants"
  on public.generation_variants for select
  using (
    exists (
      select 1 from public.generations g
      where g.id = generation_id and g.user_id = auth.uid()
    )
  );

create policy "Users can insert own generation variants"
  on public.generation_variants for insert
  with check (
    exists (
      select 1 from public.generations g
      where g.id = generation_id and g.user_id = auth.uid()
    )
  );

create policy "Users can update own generation variants"
  on public.generation_variants for update
  using (
    exists (
      select 1 from public.generations g
      where g.id = generation_id and g.user_id = auth.uid()
    )
  );

create index generation_variants_gen_idx on public.generation_variants (generation_id);

-- ─── regeneration_requests ───────────────────────────────────────────────────

create table if not exists public.regeneration_requests (
  id uuid default gen_random_uuid() primary key,
  variant_id uuid references public.generation_variants(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  instruction text not null,
  result_text text not null,
  credits_used int not null default 1,
  created_at timestamptz not null default now()
);

alter table public.regeneration_requests enable row level security;

create policy "Users can view own regeneration requests"
  on public.regeneration_requests for select
  using (auth.uid() = user_id);

create policy "Users can insert own regeneration requests"
  on public.regeneration_requests for insert
  with check (auth.uid() = user_id);

-- ─── events ──────────────────────────────────────────────────────────────────

create table if not exists public.events (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete set null,
  event_name text not null,
  properties jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;

create policy "Users can insert events"
  on public.events for insert
  with check (auth.uid() = user_id or user_id is null);

create index events_user_idx on public.events (user_id, created_at desc);
create index events_name_idx on public.events (event_name, created_at desc);

-- ─── Auto-provision on signup ─────────────────────────────────────────────────

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.user_profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  insert into public.user_policies (id)
  values (new.id)
  on conflict (id) do nothing;

  insert into public.subscriptions (id, plan, credits_remaining)
  values (new.id, 'free', 10)
  on conflict (id) do nothing;

  insert into public.credits_ledger (user_id, delta, operation, balance_after)
  values (new.id, 10, 'signup_bonus', 10);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
