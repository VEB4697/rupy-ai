-- Rupy.AI SPEC-02 Task E1: Profiles, private avatar bucket, and strict Row Level Security

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  username text unique check (username ~ '^[a-z0-9][a-z0-9_-]{2,23}$'),
  bio text not null default '',
  organization text not null default '',
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  location text not null default '',
  monthly_allowance_paise bigint not null default 0 check (monthly_allowance_paise >= 0),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete their own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Private avatars bucket (per-user path isolation: <user_id>/avatar.webp)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', false)
on conflict (id) do nothing;

create policy "Users manage only their own avatar objects"
  on storage.objects for all
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
