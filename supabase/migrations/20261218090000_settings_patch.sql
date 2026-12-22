-- Settings are saved key by key.
-- The app used to send the whole settings object on every change. Two phones editing at about the same time, or one
-- that saved while offline and sent later, could quietly undo the other's edits to other keys (card wording, quiz
-- questions, category budgets, rehearsal ticks). settings_patch merges only the top-level keys that changed and
-- removes the keys listed in p_del, in one statement. SECURITY INVOKER: the update goes through the workspaces RLS
-- policy, so only members of the workspace can change it (a non-member gets null and nothing changes).
create or replace function public.settings_patch(p_ws uuid, p_set jsonb default '{}'::jsonb, p_del text[] default '{}'::text[])
returns jsonb
language sql volatile security invoker set search_path = '' as $$
  update public.workspaces
     set settings = (case when jsonb_typeof(settings) = 'object' then settings else '{}'::jsonb end
                     || case when jsonb_typeof(p_set) = 'object' then p_set else '{}'::jsonb end)
                    - coalesce(p_del, '{}'::text[])
   where id = p_ws
  returning settings
$$;
-- Supabase grants EXECUTE on new public functions to anon and authenticated by default: only members need this one.
revoke execute on function public.settings_patch(uuid, jsonb, text[]) from public, anon;
grant execute on function public.settings_patch(uuid, jsonb, text[]) to authenticated;

-- Performance advisor: read auth.uid() once per statement instead of once per row. Same rule as before.
alter policy wm_update_self on public.workspace_members
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy wm_delete_self on public.workspace_members
  using (user_id = (select auth.uid()));

-- Performance advisor: index the foreign key workspaces.created_by.
create index if not exists workspaces_created_by_idx on public.workspaces (created_by);
