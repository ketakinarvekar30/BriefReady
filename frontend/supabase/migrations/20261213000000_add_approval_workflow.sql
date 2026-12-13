alter table public.projects
    add column if not exists approval_status text not null default 'draft'
        check (approval_status in ('draft', 'awaiting_client', 'approved', 'changes_requested')),
    add column if not exists approval_feedback text not null default '',
    add column if not exists approval_requirements jsonb not null default '{}'::jsonb,
    add column if not exists approval_updated_at timestamptz;

grant select, insert, update, delete on table public.projects to authenticated;
