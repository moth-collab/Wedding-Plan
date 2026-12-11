-- 1. The invitation's schedule comes from the app's day plan: invite_content now also returns the day-plan
--    schedule items the couple ticked "show on the invitation" (onCard), guest-facing fields only. No ticked item =
--    no `schedule` key, and the card keeps the starting schedule in rsvp/config.js.
-- 2. Registration desk: a token link (settings.checkinToken, made and rotated in the app's check-in page) lets helpers
--    check guests in from their own phones without the couple's login. They see names, side, table and party size,
--    never phone, email, diet or notes. A guest's personal key is sent only as a short hash, so a scanned check-in QR
--    can be matched on the phone without handing out the keys.

create or replace function public.invite_content(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; inv jsonb; res jsonb; sched jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings -> 'invite' into inv from public.workspaces where id = ws;
  res := case when jsonb_typeof(inv) = 'object' then coalesce((select jsonb_object_agg(k, v) from jsonb_each(inv) e(k, v)
    where k in ('heroMessage', 'welcome', 'faq', 'contacts', 'getThere', 'theme', 'en', 'updatedAt')), '{}'::jsonb) else '{}'::jsonb end;
  -- never the owner, the team note, the location or a phone number: those stay on the team sheet
  select coalesce(jsonb_agg(x.o order by x.tm), '[]'::jsonb) into sched from (
    select lpad(r.data ->> 'time', 5, '0') tm, jsonb_build_object(
      'time', lpad(r.data ->> 'time', 5, '0'),
      'title', left(coalesce(r.data ->> 'title', ''), 140),
      'titleEn', left(coalesce(r.data ->> 'titleEn', ''), 140),
      'note', left(coalesce(r.data ->> 'guestNote', ''), 300),
      'noteEn', left(coalesce(r.data ->> 'guestNoteEn', ''), 300),
      'zone', case when r.data ->> 'zone' in ('garden', 'hall', 'ballad', 'rooftop', 'moonlight') then r.data ->> 'zone' else '' end,
      'main', coalesce(r.data ->> 'main' = 'true', false)) o
    from public.records r
    where r.workspace_id = ws and r.col = 'wday' and r.data ->> 'type' = 'schedule' and r.data ->> 'onCard' = 'true'
      and coalesce(r.data ->> 'time', '') ~ '^\d{1,2}:\d{2}$' and coalesce(r.data ->> 'title', '') <> ''
    order by 1 limit 20) x;
  if jsonb_array_length(sched) > 0 then res := res || jsonb_build_object('schedule', sched); end if;
  return jsonb_build_object('ok', true, 'invite', res);
end $$;

-- the workspace a desk link belongs to (null for a malformed or unknown token)
create or replace function public.desk_ws(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select w.id from public.workspaces w
  where trim(coalesce(p_token, '')) ~ '^[A-Za-z0-9]{20,64}$' and w.settings ->> 'checkinToken' = trim(p_token)
  limit 1
$$;

-- a whole number in 0..30 from a jsonb text value, 0 for anything else
create or replace function public.desk_int(v text) returns integer
language sql immutable set search_path = '' as $$
  select case when coalesce(v, '') ~ '^\d{1,3}(\.0+)?$' then least(30, split_part(v, '.', 1)::integer) else 0 end
$$;

create or replace function public.desk_list(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; s jsonb;
begin
  ws := public.desk_ws(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into s from public.workspaces where id = ws;
  return jsonb_build_object('ok', true, 'now', public.now_iso(),
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''), 'weddingDate', coalesce(s ->> 'weddingDate', ''),
    'guests', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'name', left(coalesce(r.data ->> 'name', ''), 120),
        'side', case when r.data ->> 'side' in ('A', 'B') then r.data ->> 'side' else 'Both' end,
        'table', left(coalesce(r.data ->> 'table', ''), 20),
        'rsvp', case when r.data ->> 'rsvp' in ('yes', 'no', 'maybe') then r.data ->> 'rsvp' else 'pending' end,
        'plus', public.desk_int(r.data ->> 'plus'),
        'in', coalesce(r.data ->> 'checkedIn' = 'true', false),
        'at', coalesce(r.data ->> 'arrivedAt', ''),
        'heads', public.desk_int(r.data ->> 'arrivedHeads'),
        'kh', case when coalesce(r.data ->> 'key', '') <> ''
          then left(encode(sha256(convert_to(lower(r.data ->> 'key'), 'UTF8')), 'hex'), 16) else '' end)
      order by r.data ->> 'name')
      from public.records r where r.workspace_id = ws and r.col = 'guests' and coalesce(r.data ->> 'name', '') <> ''), '[]'::jsonb));
end $$;

-- check a guest in (p_on) or undo it; p_heads = how many came (0 = the party size), p_at = when the helper tapped
-- (sent later when the phone was offline; ignored if it is more than a day away from now)
create or replace function public.desk_checkin(p_token text, p_id text, p_on boolean, p_heads integer, p_at text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; d jsonb; h integer; at text := null;
begin
  ws := public.desk_ws(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select r.data into d from public.records r where r.workspace_id = ws and r.col = 'guests' and r.id = coalesce(p_id, '') for update;
  if d is null then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  if coalesce(p_on, false) then
    if d ->> 'checkedIn' = 'true' and coalesce(d ->> 'arrivedAt', '') <> '' then at := d ->> 'arrivedAt';
    elsif coalesce(p_at, '') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}' then
      begin
        if abs(extract(epoch from (now() - p_at::timestamptz))) < 86400 then at := to_char(p_at::timestamptz at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'); end if;
      exception when others then at := null;
      end;
    end if;
    h := greatest(0, least(30, coalesce(p_heads, 0)));
    if h < 1 then h := 1 + public.desk_int(d ->> 'plus'); end if;
    d := d || jsonb_build_object('checkedIn', true, 'arrivedAt', coalesce(at, public.now_iso()), 'arrivedHeads', h, 'arrivedBy', 'desk', 'updatedAt', public.now_iso());
  else
    d := d || jsonb_build_object('checkedIn', false, 'arrivedAt', '', 'arrivedHeads', 0, 'updatedAt', public.now_iso());
  end if;
  update public.records set data = d, updated_at = now() where workspace_id = ws and col = 'guests' and id = p_id;
  return jsonb_build_object('ok', true, 'id', p_id, 'in', d ->> 'checkedIn' = 'true', 'at', d ->> 'arrivedAt', 'heads', public.desk_int(d ->> 'arrivedHeads'));
end $$;

-- a guest who is not on the list: added as arrived. p_id comes from the phone so a retry after a lost answer adds nobody twice.
create or replace function public.desk_walkin(p_token text, p_id text, p_name text, p_heads integer, p_side text, p_at text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; nm text := left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 80); h integer := greatest(1, least(20, coalesce(p_heads, 1)));
  sd text := case when p_side in ('A', 'B') then p_side else 'Both' end; at text := null;
begin
  ws := public.desk_ws(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p_id, '') !~ '^w[A-Za-z0-9]{8,40}$' or nm = '' then return jsonb_build_object('ok', false, 'error', 'input'); end if;
  if (select count(*) from public.records where workspace_id = ws and col = 'guests') >= 3000 then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  if coalesce(p_at, '') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}' then
    begin
      if abs(extract(epoch from (now() - p_at::timestamptz))) < 86400 then at := to_char(p_at::timestamptz at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'); end if;
    exception when others then at := null;
    end;
  end if;
  insert into public.records(workspace_id, col, id, data) values (ws, 'guests', p_id, jsonb_build_object(
    'id', p_id, 'name', nm, 'side', sd, 'group', 'other', 'rsvp', 'yes', 'plus', h - 1, 'checkedIn', true, 'arrivedAt', coalesce(at, public.now_iso()),
    'arrivedHeads', h, 'arrivedBy', 'desk', 'walkIn', true, 'notes', 'เพิ่มที่โต๊ะลงทะเบียน', 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()))
  on conflict (workspace_id, col, id) do nothing;
  return jsonb_build_object('ok', true, 'id', p_id);
end $$;

revoke all on function public.invite_content(text) from public;
revoke all on function public.desk_ws(text) from public;
revoke all on function public.desk_int(text) from public;
revoke all on function public.desk_list(text) from public;
revoke all on function public.desk_checkin(text, text, boolean, integer, text) from public;
revoke all on function public.desk_walkin(text, text, text, integer, text, text) from public;
grant execute on function public.invite_content(text) to anon, authenticated;
grant execute on function public.desk_list(text) to anon, authenticated;
grant execute on function public.desk_checkin(text, text, boolean, integer, text) to anon, authenticated;
grant execute on function public.desk_walkin(text, text, text, integer, text, text) to anon, authenticated;
