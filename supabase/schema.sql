create table if not exists public.todo_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#0078d4',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists todo_lists_one_default_per_user
  on public.todo_lists (user_id)
  where is_default;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  list_id uuid not null references public.todo_lists (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  completed boolean not null default false,
  important boolean not null default false,
  my_day boolean not null default false,
  due_date date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_created_at on public.tasks (user_id, created_at);
create index if not exists todo_lists_user_created_at on public.todo_lists (user_id, created_at);

alter table public.todo_lists enable row level security;
alter table public.tasks enable row level security;

revoke all on public.todo_lists, public.tasks from anon;
grant select, insert on public.todo_lists to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

drop policy if exists "Users can read their own lists" on public.todo_lists;
create policy "Users can read their own lists"
  on public.todo_lists for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own lists" on public.todo_lists;
create policy "Users can create their own lists"
  on public.todo_lists for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own tasks" on public.tasks;
create policy "Users can read their own tasks"
  on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own tasks" on public.tasks;
create policy "Users can create their own tasks"
  on public.tasks for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.todo_lists
      where todo_lists.id = tasks.list_id
        and todo_lists.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.todo_lists
      where todo_lists.id = tasks.list_id
        and todo_lists.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks"
  on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);
