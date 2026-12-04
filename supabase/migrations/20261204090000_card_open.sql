-- Know which guests have opened their personal card link.
--
-- card_open(token, key) is called by the invitation page when a guest opens a link that carries ?g=<key>.
-- It stamps the guest record with openedAt (first open), lastOpenAt and an open count. Opens closer than
-- 30 minutes apart count once, so reloads and scrolling back don't inflate the number.
-- It returns nothing about the guest. The couple's own devices skip the call (the page checks for an app session).

create or replace function public.card_open(p_token text, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; rid text; d jsonb; k text := lower(trim(coalesce(p_key, '')));
        now_t text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
        recent text := to_char((now() - interval '30 minutes') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  ws := public.ws_by_token(p_token);
  if ws is null or k !~ '^[a-z0-9]{8,40}$' then return jsonb_build_object('ok', false); end if;
  select r.id, r.data into rid, d from public.records r
   where r.workspace_id = ws and r.col = 'guests' and r.data ->> 'key' = k limit 1;
  if rid is null then return jsonb_build_object('ok', false); end if;
  if coalesce(d ->> 'lastOpenAt', '') > recent then return jsonb_build_object('ok', true); end if;
  update public.records set data = data || jsonb_build_object(
      'openedAt', coalesce(nullif(d ->> 'openedAt', ''), now_t),
      'lastOpenAt', now_t,
      'opens', coalesce(case when coalesce(d ->> 'opens', '') ~ '^\d{1,6}$' then (d ->> 'opens')::int end, 0) + 1)
   where workspace_id = ws and col = 'guests' and id = rid;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.card_open(text, text) from public;
grant execute on function public.card_open(text, text) to anon, authenticated;
