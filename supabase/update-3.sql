-- Update 3: pictures of past question pages, so drawings stay with their question.
-- Run this once in the Supabase SQL editor, after update-2.sql. Running it twice is safe.
update storage.buckets set allowed_mime_types = array['application/pdf', 'image/jpeg'] where id = 'materials';
