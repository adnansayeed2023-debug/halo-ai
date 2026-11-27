-- =====================================================================
-- Halo AI — Supabase schema
-- Run this whole file once in Supabase Dashboard > SQL Editor.
-- It is idempotent where practical (safe to re-run).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user','admin')),
  plan text not null default 'free' check (plan in ('free','pro')),
  custom_instructions text not null default '',
  daily_limit integer,              -- per-user override; null = use plan limit
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat',
  mode text not null default 'chat',
  model text,
  pinned boolean not null default false,
  share_id uuid unique,             -- set when the owner shares a read-only link
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_user_idx on public.conversations(user_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  thinking text,                    -- summarized reasoning when "Think deeper" is on
  model text,
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages(conversation_id, created_at);

create table if not exists public.usage_logs (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists usage_user_time_idx on public.usage_logs(user_id, created_at desc);
create index if not exists usage_time_idx on public.usage_logs(created_at desc);

create table if not exists public.ai_models (
  id text primary key,              -- Claude API model string
  label text not null,
  description text not null default '',
  enabled boolean not null default true,
  is_default boolean not null default false,
  plan_required text not null default 'free' check (plan_required in ('free','pro')),
  sort_order integer not null default 0
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- columns added after the first release (safe on existing databases)
alter table public.conversations add column if not exists share_id uuid unique;
alter table public.messages add column if not exists thinking text;

-- ---------- Seed data -------------------------------------------------

insert into public.ai_models (id, label, description, enabled, is_default, plan_required, sort_order) values
  ('claude-haiku-5-5',  'Halo Fast',  'Quick answers for everyday questions', true, false, 'free', 1),
  ('claude-sonnet-5-5', 'Halo Smart', 'Balanced quality and speed',          true, true,  'free', 2),
  ('claude-opus-5-5',   'Halo Pro',   'Deepest reasoning for hard tasks',      true, false, 'pro',  3)
on conflict (id) do nothing;

insert into public.app_settings (key, value) values
  ('plan_limits', '{"free": 40, "pro": 400}'::jsonb),
  ('rate_per_minute', '8'::jsonb),
  ('system_prompt_extra', '""'::jsonb)
on conflict (key) do nothing;

-- ---------- Helpers ---------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Create a profile row for every new auth user
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Full-text-ish search over the caller's own conversations (RLS applies)
create or replace function public.search_conversations(q text)
returns setof public.conversations language sql stable security invoker set search_path = public as $$
  select c.* from public.conversations c
  where c.title ilike '%' || q || '%'
     or exists (select 1 from public.messages m
                where m.conversation_id = c.id and m.content ilike '%' || q || '%')
  order by c.updated_at desc
  limit 50;
$$;

-- ---------- Row Level Security ---------------------------------------

alter table public.profiles      enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.usage_logs    enable row level security;
alter table public.ai_models     enable row level security;
alter table public.app_settings  enable row level security;

-- profiles: read own (admins read all); users may only edit safe columns
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, custom_instructions) on public.profiles to authenticated;

-- conversations: owner can read / rename / pin / delete. Inserts happen on the server.
drop policy if exists "conv read" on public.conversations;
create policy "conv read" on public.conversations for select using (user_id = auth.uid());
drop policy if exists "conv update" on public.conversations;
create policy "conv update" on public.conversations for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "conv delete" on public.conversations;
create policy "conv delete" on public.conversations for delete using (user_id = auth.uid());
revoke update on public.conversations from authenticated, anon;
grant update (title, pinned) on public.conversations to authenticated;

-- messages: owner can read. Writes happen on the server (service role).
drop policy if exists "msg read" on public.messages;
create policy "msg read" on public.messages for select using (user_id = auth.uid());

-- usage_logs: owner or admin can read. Writes on the server.
drop policy if exists "usage read" on public.usage_logs;
create policy "usage read" on public.usage_logs for select
  using (user_id = auth.uid() or public.is_admin());

-- ai_models: everyone can read the list. Writes on the server.
drop policy if exists "models read" on public.ai_models;
create policy "models read" on public.ai_models for select using (true);

-- app_settings: admins only (server uses service role)
drop policy if exists "settings admin read" on public.app_settings;
create policy "settings admin read" on public.app_settings for select using (public.is_admin());

-- ---------- Storage (file uploads) -----------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "attachments upload own" on storage.objects;
create policy "attachments upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "attachments read own" on storage.objects;
create policy "attachments read own" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "attachments delete own" on storage.objects;
create policy "attachments delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
