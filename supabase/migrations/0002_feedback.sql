-- Grappie migration 0002: feedback from users (the "Feedback" button).
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Users can only ADD feedback. Nobody can read it through the app; you read it in the Supabase Table Editor.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  rating smallint not null check (rating between 1 and 5),
  message text not null default '' check (char_length(message) <= 1000),
  page text not null default '' check (char_length(page) <= 100),
  language text not null default 'en' check (language in ('en', 'de'))
);

alter table public.feedback enable row level security;

create policy "Users add own feedback" on public.feedback
  for insert with check ((select auth.uid()) = user_id);

grant insert on public.feedback to authenticated;
-- Supabase's defaults also give TRUNCATE / REFERENCES / TRIGGER; feedback needs none of them.
revoke truncate, references, trigger on public.feedback from authenticated, anon;
