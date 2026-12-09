-- Doos OS — Biblioteca musical na nuvem
-- Execute uma vez no Supabase Dashboard > SQL Editor.
-- Cria recursos novos; não altera nem apaga arquivos/dados existentes.

create table if not exists public.doos_music_tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  mime_type text not null default 'audio/mpeg',
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists doos_music_tracks_owner_created_idx
  on public.doos_music_tracks(owner_id, created_at desc);

alter table public.doos_music_tracks enable row level security;

drop policy if exists "Users read own Doos music" on public.doos_music_tracks;
create policy "Users read own Doos music" on public.doos_music_tracks
for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Users insert own Doos music" on public.doos_music_tracks;
create policy "Users insert own Doos music" on public.doos_music_tracks
for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "Users delete own Doos music" on public.doos_music_tracks;
create policy "Users delete own Doos music" on public.doos_music_tracks
for delete to authenticated using (owner_id = (select auth.uid()));

grant select, insert, delete on public.doos_music_tracks to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doos-music',
  'doos-music',
  false,
  52428800,
  array['audio/mpeg','audio/mp3','audio/mp4','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/flac','audio/x-flac','audio/m4a']
)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read own Doos music objects" on storage.objects;
create policy "Users read own Doos music objects" on storage.objects
for select to authenticated using (
  bucket_id = 'doos-music' and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users upload own Doos music objects" on storage.objects;
create policy "Users upload own Doos music objects" on storage.objects
for insert to authenticated with check (
  bucket_id = 'doos-music' and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users delete own Doos music objects" on storage.objects;
create policy "Users delete own Doos music objects" on storage.objects
for delete to authenticated using (
  bucket_id = 'doos-music' and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Permite que o proprietário altere apenas os metadados das próprias faixas (ex.: nome).
drop policy if exists "Users update own Doos music" on public.doos_music_tracks;
create policy "Users update own Doos music" on public.doos_music_tracks
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

grant update (name) on public.doos_music_tracks to authenticated;

-- Capas personalizadas das faixas (bucket privado separado dos áudios).
alter table public.doos_music_tracks
  add column if not exists cover_path text;

grant update (name, cover_path) on public.doos_music_tracks to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doos-music-covers',
  'doos-music-covers',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read own Doos music covers" on storage.objects;
create policy "Users read own Doos music covers" on storage.objects
for select to authenticated using (
  bucket_id = 'doos-music-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users upload own Doos music covers" on storage.objects;
create policy "Users upload own Doos music covers" on storage.objects
for insert to authenticated with check (
  bucket_id = 'doos-music-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users update own Doos music covers" on storage.objects;
create policy "Users update own Doos music covers" on storage.objects
for update to authenticated using (
  bucket_id = 'doos-music-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'doos-music-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users delete own Doos music covers" on storage.objects;
create policy "Users delete own Doos music covers" on storage.objects
for delete to authenticated using (
  bucket_id = 'doos-music-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
);
