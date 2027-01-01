-- Dayflow: Unified Tasks, Reminders & Habitify-style Habit Tracker Schema
-- Run this entire script in your Supabase Dashboard -> SQL Editor -> New Query

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ==========================================
-- 1. TASKS & REMINDERS TABLE
-- ==========================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text not null default '',
  completed boolean not null default false,
  completed_at timestamptz,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date date,
  due_time text,
  category text not null default 'Personal',
  is_reminder boolean not null default false,
  remind_at timestamptz,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_id_idx on public.tasks (user_id);
create index if not exists tasks_user_due_date_idx on public.tasks (user_id, due_date);
create index if not exists tasks_user_remind_at_idx on public.tasks (user_id, remind_at);

-- ==========================================
-- 2. HABITS TABLE (Habitify-style)
-- ==========================================
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default '✨',
  color text not null default '#6366f1',
  time_of_day text not null default 'anytime' check (time_of_day in ('morning', 'afternoon', 'evening', 'anytime')),
  frequency_days integer[] not null default '{0,1,2,3,4,5,6}',
  target_count integer not null default 1 check (target_count >= 1),
  unit text not null default 'times',
  reminder_time text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_id_idx on public.habits (user_id);

-- ==========================================
-- 3. HABIT LOGS TABLE
-- ==========================================
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  count integer not null default 1 check (count >= 0),
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, log_date);
create index if not exists habit_logs_habit_date_idx on public.habit_logs (habit_id, log_date);

-- ==========================================
-- 4. AUTO-UPDATE updated_at TRIGGER
-- ==========================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists habits_set_updated_at on public.habits;
create trigger habits_set_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

drop trigger if exists habit_logs_set_updated_at on public.habit_logs;
create trigger habit_logs_set_updated_at
  before update on public.habit_logs
  for each row execute function public.set_updated_at();

-- ==========================================
-- 5. GRANTS & ROW LEVEL SECURITY (RLS)
-- ==========================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, update, delete on public.habit_logs to authenticated;

alter table public.tasks enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

-- Tasks policies
drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
  on public.tasks for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own tasks" on public.tasks;
create policy "Users can insert their own tasks"
  on public.tasks for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks"
  on public.tasks for delete using (auth.uid() = user_id);

-- Habits policies
drop policy if exists "Users can view their own habits" on public.habits;
create policy "Users can view their own habits"
  on public.habits for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own habits" on public.habits;
create policy "Users can insert their own habits"
  on public.habits for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own habits" on public.habits;
create policy "Users can update their own habits"
  on public.habits for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own habits" on public.habits;
create policy "Users can delete their own habits"
  on public.habits for delete using (auth.uid() = user_id);

-- Habit logs policies
drop policy if exists "Users can view their own habit logs" on public.habit_logs;
create policy "Users can view their own habit logs"
  on public.habit_logs for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own habit logs" on public.habit_logs;
create policy "Users can insert their own habit logs"
  on public.habit_logs for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own habit logs" on public.habit_logs;
create policy "Users can update their own habit logs"
  on public.habit_logs for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own habit logs" on public.habit_logs;
create policy "Users can delete their own habit logs"
  on public.habit_logs for delete using (auth.uid() = user_id);

-- ==========================================
-- 6. ENABLE REALTIME CROSS-DEVICE SYNC
-- ==========================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'tasks'
  ) then
    alter publication supabase_realtime add table public.tasks;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'habits'
  ) then
    alter publication supabase_realtime add table public.habits;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'habit_logs'
  ) then
    alter publication supabase_realtime add table public.habit_logs;
  end if;
end $$;
