/* Wishes on the big screen, and invitation content edited in the app (Dec 2026).

   1. submit_wish stores the guest's choice "show this on the screen at the wedding" as data.wall (true/false).
      A reply without the field came from the old card that promised wishes stay private, so it is stored as false.
   2. invite_content(token) gives the invitation the text the couple edits in the app (settings.invite):
      opening line, letter, FAQ, emergency contacts, getting there and dress code. Only those keys leave the server. */

create or replace function public.submit_wish(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; nm text; msg text; ph jsonb := '[]'::jsonb; x text; wid text; tok text := lower(trim(coalesce(p_token, '')));
  wall boolean := lower(coalesce(p ->> 'wall', 'false')) in ('true', '1', 'yes');
begin
  ws := public.ws_by_token(tok);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p ->> 'website', '') <> '' then return jsonb_build_object('ok', true); end if;
  if (select count(*) from public.records where workspace_id = ws and col = 'wishes' and created_at > now() - interval '10 minutes') > 40
    or (select count(*) from public.records where workspace_id = ws and col = 'wishes') > 2000
    then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  nm := public.clean_text(p ->> 'name', 80);
  if char_length(nm) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  msg := left(trim(coalesce(p ->> 'message', '')), 800);
  if jsonb_typeof(p -> 'photos') = 'array' then
    for x in select jsonb_array_elements_text(p -> 'photos') limit 3 loop
      if x like tok || '/%' and exists (select 1 from storage.objects o where o.bucket_id = 'guest' and o.name = x) then ph := ph || to_jsonb(x); end if;
    end loop;
  end if;
  if msg = '' and jsonb_array_length(ph) = 0 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  wid := 'w' || lower(public.gen_code(12));
  insert into public.records(workspace_id, col, id, data) values (ws, 'wishes', wid, jsonb_build_object(
    'id', wid, 'name', nm, 'message', msg, 'photos', ph, 'side', case when p ->> 'side' in ('A','B','both') then p ->> 'side' else '' end,
    'wall', wall, 'at', public.now_iso(), 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()));
  insert into public.records(workspace_id, col, id, data) values (ws, 'activity', 'a' || lower(public.gen_code(12)),
    jsonb_build_object('at', public.now_iso(), 'by', '', 'ref', wid,
      'text', nm || ' ฝากคำอวยพร' || case when jsonb_array_length(ph) > 0 then 'และรูป ' || jsonb_array_length(ph) || ' รูป' else '' end || ' (การ์ดเชิญ)'));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.invite_content(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; inv jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings -> 'invite' into inv from public.workspaces where id = ws;
  if jsonb_typeof(inv) is distinct from 'object' then return jsonb_build_object('ok', true, 'invite', '{}'::jsonb); end if;
  return jsonb_build_object('ok', true, 'invite', coalesce((select jsonb_object_agg(k, v) from jsonb_each(inv) e(k, v)
    where k in ('heroMessage', 'welcome', 'faq', 'contacts', 'getThere', 'theme', 'en', 'updatedAt')), '{}'::jsonb));
end $$;

revoke all on function public.submit_wish(text, jsonb) from public;
revoke all on function public.invite_content(text) from public;
grant execute on function public.submit_wish(text, jsonb) to anon, authenticated;
grant execute on function public.invite_content(text) to anon, authenticated;
