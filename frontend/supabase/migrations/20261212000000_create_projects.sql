create table if not exists public.projects (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    title text not null,
    original_request text not null,
    analysis jsonb not null,
    brief text not null default '',
    answers jsonb not null default '[]'::jsonb,
    scope_changes jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists projects_user_updated_at_idx
    on public.projects (user_id, updated_at desc);

alter table public.projects enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.projects to authenticated;

create policy "Users can read their own projects"
    on public.projects for select
    to authenticated
    using ((select auth.uid()) = user_id);

create policy "Users can create their own projects"
    on public.projects for insert
    to authenticated
    with check ((select auth.uid()) = user_id);

create policy "Users can update their own projects"
    on public.projects for update
    to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy "Users can delete their own projects"
    on public.projects for delete
    to authenticated
    using ((select auth.uid()) = user_id);
