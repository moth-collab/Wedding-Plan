-- Personal card links, "you already replied", per-guest plus-one cap, and a read-only run sheet for the wedding team.
--
-- * Each guest record can carry a random `key` (set by the app when the couple sends that guest's card).
--   The card link carries it as ?g=<key>. guest_card() returns that one guest's reply so the card can say
--   "you already answered" and pre-fill the form; it never returns email or phone.
-- * submit_rsvp() matches the guest by key first (then email / phone / name as before) and caps the
--   number of plus-ones at the guest's `plusMax` when the couple set one.
-- * team_sheet() returns the day-of run sheet for a separate secret token kept in workspace
--   settings.teamToken (members create and rotate it in the app). Guests' rsvp_token does not open it.

create or replace function public.submit_rsvp(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; nm text; em text; ph text; rs text; pl int; ex_id text; ex_data jsonb; gid text; body jsonb; msg text; digits text; gk text;
begin
  select id into ws from public.workspaces where rsvp_token = lower(trim(coalesce(p_token,'')));
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p ->> 'website', '') <> '' then return jsonb_build_object('ok', true); end if;
  if (select count(*) from public.records where workspace_id = ws and col = 'guests' and data ->> 'rsvpAt' > (now() - interval '10 minutes')::text) > 40
    then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  if (select count(*) from public.records where workspace_id = ws and col = 'guests') > 3000 then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  nm := left(regexp_replace(trim(coalesce(p ->> 'name','')), '[[:cntrl:]]', ' ', 'g'), 120);
  if char_length(nm) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  em := lower(left(trim(coalesce(p ->> 'email','')), 120));
  if em <> '' and em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  rs := p ->> 'rsvp';
  if rs is null or rs not in ('yes','no','maybe') then return jsonb_build_object('ok', false, 'error', 'rsvp'); end if;
  pl := case when rs = 'no' then 0 else greatest(0, least(10, case when coalesce(p ->> 'plus','') ~ '^\d{1,3}$' then (p ->> 'plus')::int else 0 end)) end;
  ph := left(trim(coalesce(p ->> 'phone','')), 40);
  digits := regexp_replace(ph, '\D', '', 'g');
  msg := left(regexp_replace(trim(coalesce(p ->> 'message','')), '[[:cntrl:]]', ' ', 'g'), 500);
  gk := lower(left(trim(coalesce(p ->> 'key','')), 40));

  -- 1) the guest's personal link
  if gk ~ '^[a-z0-9]{8,40}$' then
    select r.id, r.data into ex_id, ex_data from public.records r
     where r.workspace_id = ws and r.col = 'guests' and r.data ->> 'key' = gk limit 1;
  end if;
  -- 2) as before: email, phone, or name
  if ex_id is null then
    select r.id, r.data into ex_id, ex_data from public.records r
     where r.workspace_id = ws and r.col = 'guests' and (
       (em <> '' and lower(r.data ->> 'email') = em)
       or (em = '' and length(digits) >= 9 and regexp_replace(coalesce(r.data ->> 'phone',''), '\D', '', 'g') = digits)
       or (lower(trim(r.data ->> 'name')) = lower(nm) and (em = '' or coalesce(r.data ->> 'email','') = ''))
     )
     order by (lower(r.data ->> 'email') = em) desc nulls last
     limit 1;
  end if;
  if ex_id is not null and coalesce(ex_data ->> 'plusMax','') ~ '^\d{1,2}$' then pl := least(pl, (ex_data ->> 'plusMax')::int); end if;

  body := jsonb_build_object('rsvp', rs, 'plus', pl, 'rsvpAt', now()::text, 'source', 'rsvp',
           'updatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
  if coalesce(p ->> 'diet','') <> '' or rs = 'no' then body := body || jsonb_build_object('diet', left(coalesce(p ->> 'diet',''), 120)); end if;
  if coalesce(p ->> 'side','') in ('A','B','both') then body := body || jsonb_build_object('side', p ->> 'side'); end if;
  if em <> '' then body := body || jsonb_build_object('email', em); end if;
  if ph <> '' then body := body || jsonb_build_object('phone', ph); end if;
  if msg <> '' then body := body || jsonb_build_object('message', msg); end if;

  if ex_id is not null then
    update public.records set data = ex_data || body where workspace_id = ws and col = 'guests' and id = ex_id;
    gid := ex_id;
  else
    gid := 'r' || lower(public.gen_code(12));
    insert into public.records(workspace_id, col, id, data) values (ws, 'guests', gid,
      jsonb_build_object('id', gid, 'name', nm, 'group', 'other', 'side', 'both', 'table', '', 'notes', '',
        'createdAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) || body);
  end if;
  insert into public.records(workspace_id, col, id, data) values (ws, 'activity', 'a' || lower(public.gen_code(12)),
    jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'by', '', 'ref', gid,
      'text', coalesce(ex_data ->> 'name', nm) || case rs when 'yes' then ' ตอบรับว่าจะมาร่วมงาน' when 'no' then ' ตอบว่าไม่สะดวกมา' else ' ตอบว่ายังไม่แน่ใจ' end || ' (ฟอร์มแขก)'));
  return jsonb_build_object('ok', true, 'updated', ex_id is not null, 'plus', pl);
end $$;

create or replace function public.guest_card(p_token text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; d jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null or lower(coalesce(p_key,'')) !~ '^[a-z0-9]{8,40}$' then return jsonb_build_object('ok', false); end if;
  select r.data into d from public.records r
   where r.workspace_id = ws and r.col = 'guests' and r.data ->> 'key' = lower(p_key) limit 1;
  if d is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true,
    'name', coalesce(d ->> 'name', ''), 'callName', coalesce(d ->> 'callName', ''), 'side', coalesce(d ->> 'side', ''),
    'rsvp', case when d ->> 'rsvp' in ('yes','no','maybe') then d ->> 'rsvp' else '' end,
    'plus', case when coalesce(d ->> 'plus','') ~ '^\d{1,3}$' then (d ->> 'plus')::int else 0 end,
    'plusMax', case when coalesce(d ->> 'plusMax','') ~ '^\d{1,2}$' then (d ->> 'plusMax')::int else null end,
    'diet', coalesce(d ->> 'diet', ''), 'rsvpAt', coalesce(d ->> 'rsvpAt', ''));
end $$;

create or replace function public.team_sheet(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; s jsonb; t text := trim(coalesce(p_token, ''));
begin
  if t !~ '^[A-Za-z0-9]{20,64}$' then return jsonb_build_object('ok', false); end if;
  select id, settings into ws, s from public.workspaces where settings ->> 'teamToken' = t limit 1;
  if ws is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true,
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''), 'weddingDate', coalesce(s ->> 'weddingDate', ''),
    'note', coalesce(s ->> 'teamNote', ''),
    'wday', coalesce((select jsonb_agg(jsonb_build_object('type', r.data ->> 'type', 'time', r.data ->> 'time', 'title', r.data ->> 'title',
        'owner', r.data ->> 'owner', 'location', r.data ->> 'location', 'note', r.data ->> 'note', 'phone', r.data ->> 'phone',
        'link', r.data ->> 'link', 'done', coalesce((r.data ->> 'done')::boolean, false)) order by r.data ->> 'time')
      from public.records r where r.workspace_id = ws and r.col = 'wday'), '[]'::jsonb),
    'vendors', coalesce((select jsonb_agg(jsonb_build_object('name', r.data ->> 'name', 'cat', r.data ->> 'cat',
        'contact', r.data ->> 'contact', 'phone', r.data ->> 'phone') order by r.data ->> 'cat')
      from public.records r where r.workspace_id = ws and r.col = 'vendors' and r.data ->> 'status' in ('booked','completed')), '[]'::jsonb));
end $$;

revoke all on function public.guest_card(text, text) from public;
revoke all on function public.team_sheet(text) from public;
grant execute on function public.guest_card(text, text) to anon, authenticated;
grant execute on function public.team_sheet(text) to anon, authenticated;
