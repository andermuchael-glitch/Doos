-- Doos OS Cloud v1 — Supabase PostgreSQL
-- Execute in Supabase Dashboard > SQL Editor on a NEW project.
-- Safe foundation: creates new tables and a private storage bucket; does not alter legacy IndexedDB.

create extension if not exists pgcrypto;

create table if not exists public.doos_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.doos_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  collection text not null check (collection in (
    'files','notes','tasks','calendar','contacts','pdf_annotations',
    'settings','radio_favorites','notifications','spreadsheets'
  )),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, collection, id)
);

create index if not exists doos_records_owner_collection_updated_idx
  on public.doos_records(owner_id, collection, updated_at desc);
create index if not exists doos_records_data_gin_idx
  on public.doos_records using gin(data);

create or replace function public.doos_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists doos_profiles_updated_at on public.doos_profiles;
create trigger doos_profiles_updated_at before update on public.doos_profiles
for each row execute function public.doos_set_updated_at();

drop trigger if exists doos_records_updated_at on public.doos_records;
create trigger doos_records_updated_at before update on public.doos_records
for each row execute function public.doos_set_updated_at();

create or replace function public.doos_handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.doos_profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists doos_on_auth_user_created on auth.users;
create trigger doos_on_auth_user_created
after insert on auth.users
for each row execute function public.doos_handle_new_user();

alter table public.doos_profiles enable row level security;
alter table public.doos_records enable row level security;

drop policy if exists "Users read own Doos profile" on public.doos_profiles;
create policy "Users read own Doos profile" on public.doos_profiles
for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Users update own Doos profile" on public.doos_profiles;
create policy "Users update own Doos profile" on public.doos_profiles
for update to authenticated using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Users read own Doos records" on public.doos_records;
create policy "Users read own Doos records" on public.doos_records
for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Users insert own Doos records" on public.doos_records;
create policy "Users insert own Doos records" on public.doos_records
for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "Users update own Doos records" on public.doos_records;
create policy "Users update own Doos records" on public.doos_records
for update to authenticated using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
drop policy if exists "Users delete own Doos records" on public.doos_records;
create policy "Users delete own Doos records" on public.doos_records
for delete to authenticated using (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('doos-user-files', 'doos-user-files', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "Users read own Doos files" on storage.objects;
create policy "Users read own Doos files" on storage.objects
for select to authenticated using (
  bucket_id = 'doos-user-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users upload own Doos files" on storage.objects;
create policy "Users upload own Doos files" on storage.objects
for insert to authenticated with check (
  bucket_id = 'doos-user-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users update own Doos files" on storage.objects;
create policy "Users update own Doos files" on storage.objects
for update to authenticated using (
  bucket_id = 'doos-user-files' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'doos-user-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users delete own Doos files" on storage.objects;
create policy "Users delete own Doos files" on storage.objects
for delete to authenticated using (
  bucket_id = 'doos-user-files' and (storage.foldername(name))[1] = (select auth.uid())::text
);

grant select, update on public.doos_profiles to authenticated;
grant select, insert, update, delete on public.doos_records to authenticated;

-- Cloud smoke test after creating a user:
-- select count(*) from public.doos_records where owner_id = auth.uid();
