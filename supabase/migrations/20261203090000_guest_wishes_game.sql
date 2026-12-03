-- OUR DAY · guest wishes, memory photos and the guest game
-- Applied to production (our-day) on 2026-12-03.
--
-- Adds two collections to `records`:
--   wishes  — a guest's blessing for the couple, with up to 3 memory photos
--   plays   — one guest's run of the guessing game (score computed on the server)
-- Guests stay anonymous: everything goes through security-definer RPCs keyed by the
-- workspace's rsvp_token, exactly like submit_rsvp(). Nothing here returns private data,
-- except game_board(), which returns the display names and scores guests chose to post.
--
-- Photos: private bucket `guest`, objects at `<rsvp_token>/<random>.jpg`.
-- Anonymous users may only INSERT there (no read, list, overwrite or delete), only into a
-- folder that is a real rsvp_token, only images up to 5 MB, and at most 900 files per wedding.
-- The couple (workspace members) can read and delete them.

alter table public.records drop constraint if exists records_col_check;
alter table public.records add constraint records_col_check check (col in
  ('tasks','expenses','vendors','guests','events','ideas','polls','memories','quests','answers','activity','wday','gifts','wishes','plays'));

create or replace function public.ws_by_token(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.workspaces where rsvp_token = lower(trim(coalesce(p_token, '')));
$$;
revoke all on function public.ws_by_token(text) from public, anon, authenticated;

create or replace function public.now_iso() returns text language sql stable set search_path = '' as $$
  select to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;

create or replace function public.clean_text(t text, n int) returns text language sql immutable set search_path = '' as $$
  select left(regexp_replace(trim(coalesce(t, '')), '[[:cntrl:]]', ' ', 'g'), n);
$$;

/* ---------- photo bucket ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest', 'guest', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.guest_upload_ok(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select array_length(storage.foldername(p_name), 1) = 1
     and p_name ~ '^[a-z0-9]{24}/[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|png|webp)$'
     and public.ws_by_token((storage.foldername(p_name))[1]) is not null
     and (select count(*) from storage.objects o where o.bucket_id = 'guest' and o.name like (storage.foldername(p_name))[1] || '/%') < 900;
$$;
create or replace function public.guest_folder_member(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member(public.ws_by_token((storage.foldername(p_name))[1]));
$$;
revoke all on function public.guest_upload_ok(text) from public;
revoke all on function public.guest_folder_member(text) from public, anon;
grant execute on function public.guest_upload_ok(text) to anon, authenticated;
grant execute on function public.guest_folder_member(text) to authenticated;

create policy guest_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'guest' and public.guest_upload_ok(name));
create policy guest_select on storage.objects for select to authenticated
  using (bucket_id = 'guest' and public.guest_folder_member(name));
create policy guest_delete on storage.objects for delete to authenticated
  using (bucket_id = 'guest' and public.guest_folder_member(name));

/* ---------- wishes ---------- */
create or replace function public.submit_wish(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; nm text; msg text; ph jsonb := '[]'::jsonb; x text; wid text; tok text := lower(trim(coalesce(p_token, '')));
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
    'at', public.now_iso(), 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()));
  insert into public.records(workspace_id, col, id, data) values (ws, 'activity', 'a' || lower(public.gen_code(12)),
    jsonb_build_object('at', public.now_iso(), 'by', '', 'ref', wid,
      'text', nm || ' ฝากคำอวยพร' || case when jsonb_array_length(ph) > 0 then 'และรูป ' || jsonb_array_length(ph) || ' รูป' else '' end || ' (การ์ดเชิญ)'));
  return jsonb_build_object('ok', true);
end $$;

/* ---------- guest game ----------
   The couple keeps the game in workspaces.settings.game:
   {open:bool, title:text, prize:text, questions:[{id, q, choices:[text], answer:int}]}
   get_game() hands guests the questions without answers; submit_game() scores on the server. */
create or replace function public.get_game(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; s jsonb; g jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into s from public.workspaces where id = ws;
  g := coalesce(s -> 'game', '{}'::jsonb);
  return jsonb_build_object('ok', true, 'open', coalesce((g ->> 'open')::boolean, false),
    'title', coalesce(g ->> 'title', ''), 'prize', coalesce(g ->> 'prize', ''),
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q ->> 'id', 'q', q ->> 'q', 'choices', q -> 'choices', 'who', q ->> 'who'))
                           from jsonb_array_elements(coalesce(g -> 'questions', '[]'::jsonb)) q), '[]'::jsonb));
end $$;

create or replace function public.submit_game(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; s jsonb; qs jsonb; nm text; ans jsonb; score int := 0; total int; i int; prev record; pid text; ms int; rnk int;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into s from public.workspaces where id = ws;
  if not coalesce((s -> 'game' ->> 'open')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if (select count(*) from public.records where workspace_id = ws and col = 'plays' and created_at > now() - interval '10 minutes') > 120
    or (select count(*) from public.records where workspace_id = ws and col = 'plays') > 3000
    then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  nm := public.clean_text(p ->> 'name', 40);
  if char_length(nm) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  qs := coalesce(s -> 'game' -> 'questions', '[]'::jsonb);
  total := jsonb_array_length(qs);
  ans := case when jsonb_typeof(p -> 'answers') = 'array' then p -> 'answers' else '[]'::jsonb end;
  for i in 0 .. total - 1 loop
    if (ans ->> i) ~ '^\d{1,2}$' and (ans ->> i)::int = (qs -> i ->> 'answer')::int then score := score + 1; end if;
  end loop;
  ms := case when coalesce(p ->> 'ms', '') ~ '^\d{1,7}$' then least(3600000, (p ->> 'ms')::int) else 0 end;
  -- one play per display name: a repeat returns the first result instead of overwriting it
  select r.id, r.data into prev from public.records r where r.workspace_id = ws and r.col = 'plays' and lower(r.data ->> 'name') = lower(nm) limit 1;
  if prev.id is not null then
    return jsonb_build_object('ok', true, 'again', true, 'score', (prev.data ->> 'score')::int, 'total', (prev.data ->> 'total')::int);
  end if;
  pid := 'p' || lower(public.gen_code(12));
  insert into public.records(workspace_id, col, id, data) values (ws, 'plays', pid, jsonb_build_object(
    'id', pid, 'name', nm, 'score', score, 'total', total, 'ms', ms, 'answers', ans,
    'at', public.now_iso(), 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()));
  select count(*) + 1 into rnk from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id <> pid
    and ((r.data ->> 'score')::int > score or ((r.data ->> 'score')::int = score and (r.data ->> 'ms')::int < ms));
  return jsonb_build_object('ok', true, 'score', score, 'total', total, 'rank', rnk);
end $$;

create or replace function public.game_board(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by (x ->> 'score')::int desc, (x ->> 'ms')::int asc), '[]'::jsonb) from (
    select jsonb_build_object('name', r.data ->> 'name', 'score', (r.data ->> 'score')::int, 'total', (r.data ->> 'total')::int, 'ms', coalesce((r.data ->> 'ms')::int, 0)) x
    from public.records r
    where r.workspace_id = public.ws_by_token(p_token) and r.col = 'plays'
    order by (r.data ->> 'score')::int desc, coalesce((r.data ->> 'ms')::int, 0) asc
    limit 10) t;
$$;

revoke all on function public.submit_wish(text, jsonb) from public;
revoke all on function public.get_game(text) from public;
revoke all on function public.submit_game(text, jsonb) from public;
revoke all on function public.game_board(text) from public;
grant execute on function public.submit_wish(text, jsonb) to anon, authenticated;
grant execute on function public.get_game(text) to anon, authenticated;
grant execute on function public.submit_game(text, jsonb) to anon, authenticated;
grant execute on function public.game_board(text) to anon, authenticated;
