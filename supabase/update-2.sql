-- Update 2: long PDFs, read a part at a time.
-- Run this once in the Supabase SQL editor, after update-1.sql. Running it twice is safe.

-- How far the app has read, so an interrupted file can carry on. Empty means it is finished.
alter table public.materials add column if not exists pages_read int;

-- Original PDFs up to 50 MB, the most the free Supabase plan accepts.
update storage.buckets set file_size_limit = 52428800 where id = 'materials';

notify pgrst, 'reload schema';
