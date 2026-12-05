# Doos OS — Supabase Cloud

This folder contains the first cloud-backend foundation for Doos OS.

## Architecture
- Supabase Auth: real email/password accounts.
- PostgreSQL: user-owned app records in `public.doos_records`.
- Supabase Storage: private files in `doos-user-files`.
- Row Level Security: every record and object is isolated by authenticated user ID.
- Existing browser IndexedDB remains untouched as the legacy backup until the migration is verified.

## Create a new Supabase project
1. Open https://supabase.com/dashboard and create a new project.
2. Choose a strong database password and save it in your password manager. Do not send it in chat or commit it.
3. In Project Settings > API, copy the Project URL and the publishable/anon key.
4. Open SQL Editor, paste the complete contents of `schema.sql`, and run it.
5. In Authentication > URL Configuration, set the Site URL to the GitHub Pages URL for Doos and add that URL to Redirect URLs.

## Important security rules
- Only the Project URL and publishable/anon key belong in the browser app.
- NEVER put the service_role key or database password in GitHub, frontend JavaScript, or chat.
- RLS policies in `schema.sql` are required. Do not disable RLS.
- This schema creates new tables and a private bucket; it does not import or delete legacy browser data.

## Record model
`doos_records` is a user-scoped JSONB collection table. Supported collection names:
`files`, `notes`, `tasks`, `calendar`, `contacts`, `pdf_annotations`, `settings`, `radio_favorites`, `notifications`, `spreadsheets`.

Use a stable UUID for each record's `id`, and always set `owner_id` to the authenticated user's ID. The app must never trust an owner ID supplied by an unauthenticated client.

## Current implementation status
The app includes Supabase email/password authentication and a first manual sync for text-based files, tasks, and metadata. In Settings > Supabase Cloud, choose “Enviar dados deste dispositivo” to upload, or “Baixar dados da nuvem” to add records missing from the current browser. Download never overwrites existing local records. Binary files (images, PDFs, and other blobs), automatic background sync, offline queue/retry, and conflict resolution are not included yet. Keep exporting a local backup before testing.
