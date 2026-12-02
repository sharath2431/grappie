-- Grappie migration 0001: saved interviews.
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Grappie shares the Supabase project (and its login + "usage_events" table) with Cocode.
-- The table "usage_events" must already exist (it does if Cocode's migration 0001 was run).

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  language text not null check (language in ('en', 'de')),
  interview_type text not null check (interview_type in ('technical', 'hr', 'behavioural', 'mixed')),
  target_role text check (char_length(target_role) <= 100),
  target_company text check (char_length(target_company) <= 100),
  model text not null,
  duration_seconds integer not null check (duration_seconds between 0 and 7200),
  overall_score smallint not null check (overall_score between 0 and 100),
  answer_quality smallint not null check (answer_quality between 0 and 100),
  completion smallint not null check (completion between 0 and 100),
  delivery jsonb not null default '{}'::jsonb,  -- camera + speech numbers
  summary jsonb not null default '{}'::jsonb,   -- strengths, weaknesses, improvements, verdict
  items jsonb not null default '[]'::jsonb      -- questions, answers, feedback per answer
);

-- The history list is always "my interviews, newest first": this index matches that exactly.
create index if not exists interview_sessions_user_created_idx
  on public.interview_sessions (user_id, created_at desc);

-- Row Level Security: every user can only see, add and delete their OWN interviews.
alter table public.interview_sessions enable row level security;

create policy "Users read own interviews" on public.interview_sessions
  for select using ((select auth.uid()) = user_id);
create policy "Users insert own interviews" on public.interview_sessions
  for insert with check ((select auth.uid()) = user_id);
create policy "Users delete own interviews" on public.interview_sessions
  for delete using ((select auth.uid()) = user_id);

grant select, insert, delete on public.interview_sessions to authenticated;
