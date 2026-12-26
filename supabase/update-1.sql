-- Update 1: original PDFs, exact page sources, and several cards per topic.
-- Run this once in the Supabase SQL editor, after schema.sql. Running it twice is safe.

alter table public.materials add column if not exists kind text not null default 'text';
alter table public.materials add column if not exists page_count int;
alter table public.materials drop constraint if exists materials_text_check;
alter table public.materials add constraint materials_text_check check (char_length(text) <= 400000);
alter table public.topics drop constraint if exists topics_material_fk;
alter table public.materials drop constraint if exists materials_id_user_key;
alter table public.materials add constraint materials_id_user_key unique (id, user_id);

alter table public.topics add column if not exists material_id uuid;
alter table public.topics add column if not exists segments jsonb not null default '[]';
alter table public.topics add column if not exists parts jsonb not null default '[]';
alter table public.topics add column if not exists progress jsonb not null default '{"done":[],"missed":[]}';
alter table public.topics add constraint topics_material_fk
  foreign key (material_id, user_id) references public.materials (id, user_id) on delete cascade;
create index if not exists topics_material_idx on public.topics (material_id, user_id);

-- A private place for the original PDFs. Each student has a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 26214400, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "own files: read" on storage.objects;
drop policy if exists "own files: add" on storage.objects;
drop policy if exists "own files: change" on storage.objects;
drop policy if exists "own files: remove" on storage.objects;
create policy "own files: read" on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files: change" on storage.objects for update to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Tell the API about the new columns straight away.
notify pgrst, 'reload schema';
