-- Short links for the invitation: moth-mon/?<code> (Thai preview) and moth-mon/en/?<code> (English preview).
-- The code is a guest's own key (records.data.key) or the couple's code for the card anyone may open (workspaces.settings.linkCode).
-- invite_open(code) answers with what a long link carries itself, so the card can go on as before:
--   k       the invitation's token (what stands after ?k= in a long link)
--   g       that guest's key, or null for the general code
--   l       the general code, for the "share this card" button (a guest never shares their own link)
--   invite  the same wording invite_content returns, so opening a card stays one request
-- It opens nothing new: a guest's key has only ever been handed out inside a link that also carried the token. Codes are 8 or more random
-- letters and digits, and an unknown code gets the same answer as a malformed one. When two workspaces hold the same code the older one
-- wins, so nobody can take over a link by saving its code in a workspace of their own.

create or replace function public.invite_open(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c text := lower(trim(coalesce(p_code, ''))); w record; j jsonb;
begin
  if c !~ '^[a-z0-9]{8,40}$' then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select x.rsvp_token tok, x.settings ->> 'linkCode' code into w
    from public.workspaces x
    where x.settings ->> 'linkCode' = c
      or exists (select 1 from public.records r where r.workspace_id = x.id and r.col = 'guests' and r.data ->> 'key' = c)
    order by x.created_at limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  j := public.invite_content(w.tok);
  return jsonb_build_object('ok', true, 'k', w.tok,
    'g', case when w.code is distinct from c then c end,
    'l', case when w.code ~ '^[a-z0-9]{8,40}$' then w.code end,
    'invite', coalesce(j -> 'invite', '{}'::jsonb));
end $$;

revoke all on function public.invite_open(text) from public;
grant execute on function public.invite_open(text) to anon, authenticated;
