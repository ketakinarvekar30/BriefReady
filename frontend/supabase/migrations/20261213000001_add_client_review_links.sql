create extension if not exists pgcrypto with schema extensions;

alter table public.projects
    add column if not exists client_review_token_hash text,
    add column if not exists client_review_expires_at timestamptz;

create unique index if not exists projects_client_review_token_hash_idx
    on public.projects (client_review_token_hash)
    where client_review_token_hash is not null;

create or replace function public.get_project_for_client_review(p_token text)
returns jsonb
language sql
security definer
set search_path = public, extensions
as $$
    select jsonb_build_object(
        'id', id,
        'title', title,
        'brief', brief,
        'analysis', analysis,
        'approval_status', approval_status,
        'approval_feedback', approval_feedback,
        'approval_requirements', approval_requirements,
        'updated_at', updated_at
    )
    from public.projects
    where length(p_token) = 43
      and client_review_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
      and client_review_expires_at > now()
    limit 1;
$$;

drop function if exists public.submit_project_client_review(text, text, text);

create or replace function public.submit_project_client_review(
    p_token text,
    p_decision text,
    p_feedback text default '',
    p_requirement_decisions jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
    if coalesce(p_decision, '') not in ('approved', 'changes_requested')
        or length(coalesce(p_feedback, '')) > 5000
        or jsonb_typeof(coalesce(p_requirement_decisions, '{}'::jsonb)) <> 'object'
        or pg_column_size(coalesce(p_requirement_decisions, '{}'::jsonb)) > 10000 then
        return false;
    end if;

    update public.projects
    set approval_status = case
            when p_decision = 'changes_requested' then 'changes_requested'
            when jsonb_array_length(coalesce(analysis -> 'confirmed', '[]'::jsonb)) = (
                select count(*)
                from jsonb_array_elements(coalesce(analysis -> 'confirmed', '[]'::jsonb))
                    with ordinality as requirement(item, position)
                where p_requirement_decisions ->> (requirement.position - 1)::text = 'true'
            ) then 'approved'
            else 'awaiting_client'
        end,
        approval_feedback = coalesce(p_feedback, ''),
        approval_requirements = coalesce(p_requirement_decisions, '{}'::jsonb),
        approval_updated_at = now(),
        updated_at = now()
    where length(p_token) = 43
      and client_review_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
      and client_review_expires_at > now();

    return found;
end;
$$;

revoke all on function public.get_project_for_client_review(text) from public;
revoke all on function public.submit_project_client_review(text, text, text, jsonb) from public;
grant usage on schema public to anon, authenticated;
grant execute on function public.get_project_for_client_review(text) to anon, authenticated;
grant execute on function public.submit_project_client_review(text, text, text, jsonb) to anon, authenticated;
