-- Reteach database. Paste all of this into the Supabase SQL editor and run it once.
-- Every table has a user_id and Row Level Security. Foreign keys include user_id,
-- so a row can never be attached to another student's course or session.
-- The study plan is worked out from topics, so it needs no table.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  struggles text[] not null default '{}',
  focus_minutes int not null default 15 check (focus_minutes between 5 and 120),
  text_size text not null default 'normal',
  spacing text not null default 'normal',
  survey_done boolean not null default false
);

create table public.courses (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  exam_date date,
  minutes_per_day int not null default 20 check (minutes_per_day between 5 and 600),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.materials (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  course_id uuid not null,
  title text not null,
  text text not null check (char_length(text) <= 100000),
  created_at timestamptz not null default now(),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create table public.topics (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  course_id uuid not null,
  title text not null,
  source_heading text not null default '',
  source_text text not null,
  position int not null,
  status text not null default 'not_started' check (status in ('not_started', 'shaky', 'solid')),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create table public.past_questions (
  course_id uuid primary key,
  user_id uuid not null default auth.uid(),
  text text not null check (char_length(text) <= 100000),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create table public.style_profiles (
  course_id uuid primary key,
  user_id uuid not null default auth.uid(),
  style jsonb not null,
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create table public.sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  course_id uuid not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  summary jsonb not null default '{}',
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  session_id uuid not null,
  topic_id uuid,
  question text not null,
  answer text not null,
  correct boolean,
  hints_used int not null default 0,
  seconds int not null default 0,
  foreign key (session_id, user_id) references public.sessions (id, user_id) on delete cascade
);

create table public.adaptations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  session_id uuid not null,
  topic_id uuid,
  signal text not null,
  old_method text,
  new_method text,
  reason text not null,
  foreign key (session_id, user_id) references public.sessions (id, user_id) on delete cascade
);

create index on public.courses (user_id);
create index on public.materials (course_id, user_id);
create index on public.topics (course_id, user_id);
create index on public.sessions (course_id, user_id);
create index on public.attempts (session_id, user_id);
create index on public.adaptations (session_id, user_id);

-- The same rule everywhere: a signed-in student reaches only their own rows.
do $$
declare t text;
begin
  foreach t in array array['profiles','courses','materials','topics','past_questions','style_profiles','sessions','attempts','adaptations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy "own rows: read" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: add" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: change" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: remove" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- "Delete my data": removes the signed-in student's account and, by cascade, every row they own.
create function public.delete_my_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
