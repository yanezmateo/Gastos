create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  user_name text,
  category text not null default 'sugerencia' check (category in ('error', 'sugerencia', 'otro')),
  message text not null,
  screenshots jsonb not null default '[]'::jsonb,
  emailed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_user_created_idx
  on public.app_feedback (user_id, created_at desc);

alter table public.app_feedback enable row level security;

drop policy if exists "Users can insert own feedback" on public.app_feedback;
create policy "Users can insert own feedback"
  on public.app_feedback for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can view own feedback" on public.app_feedback;
create policy "Users can view own feedback"
  on public.app_feedback for select
  to authenticated
  using (auth.uid() = user_id);
