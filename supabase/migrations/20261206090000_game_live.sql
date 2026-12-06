/* ---------- quiz, live mode: everyone plays the same question at the same time (Kahoot style) ----------
   The couple (or the MC) runs the game from the app's big screen. game_host() moves it on: open a room, start/next
   question, reveal, end, close. Guests' phones poll game_live() about once a second and answer with game_live_answer().
   The server owns the clock: a question is open from t0 to t1 (epoch ms), an answer counts only inside that window,
   and once t1 has passed every caller sees the question as revealed even before the host presses "reveal".

   Storage (no new table, no change to the col check):
   - the room state is the 'plays' record id 'LIVE':
       {id, pending:true, kind:'live', on, session, phase:'lobby'|'q'|'reveal'|'end', i, n, secs, t0, t1}
   - each live player is a 'plays' record id 'l' || <play id from the phone>:
       {id, pending:true, kind:'lp', session, name, locked:{i:choice}, ms:{i:ms}, pts:{i:points}, points, score}
   Both stay pending:true, so the self-paced scoreboard (game_board, submit_game rank, the app's ranking) never sees them.
   The settings jsonb is not touched: the app writes settings as a whole and would overwrite a live state kept there.

   Points: a right answer earns 500..1000, more the faster it came (1000 * (1 - elapsed / time / 2)); a wrong or
   missing answer earns 0. The right answer of the open question is never sent before it is revealed. */

create or replace function public.live_now_ms() returns bigint language sql volatile set search_path = '' as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint;
$$;
revoke all on function public.live_now_ms() from public, anon, authenticated;

create or replace function public.live_state(ws uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select r.data from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = 'LIVE';
$$;
revoke all on function public.live_state(uuid) from public, anon, authenticated;

/* ---- host: only members of the workspace ---- */
create or replace function public.game_host(p_ws uuid, p_action text, p_secs int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare st jsonb; s jsonb; n int; nowm bigint := public.live_now_ms(); secs int; i int; ph text;
begin
  if p_ws is null or not public.is_member(p_ws) then return jsonb_build_object('ok', false, 'error', 'member'); end if;
  select settings into s from public.workspaces where id = p_ws;
  n := jsonb_array_length(coalesce(s -> 'game' -> 'questions', '[]'::jsonb));
  st := coalesce(public.live_state(p_ws), jsonb_build_object('id', 'LIVE', 'pending', true, 'kind', 'live', 'on', false));
  secs := least(120, greatest(5, coalesce(p_secs, (st ->> 'secs')::int, 20)));
  i := coalesce((st ->> 'i')::int, -1);
  ph := coalesce(st ->> 'phase', 'off');

  if p_action = 'open' then
    if n < 1 then return jsonb_build_object('ok', false, 'error', 'questions'); end if;
    st := st || jsonb_build_object('on', true, 'session', lower(public.gen_code(10)), 'phase', 'lobby', 'i', -1, 'n', n,
      'secs', secs, 't0', null, 't1', null, 'openedAt', public.now_iso());
    -- a new room starts empty: players of earlier rooms (rehearsals included) are only kept until then
    delete from public.records r where r.workspace_id = p_ws and r.col = 'plays' and r.data ->> 'kind' = 'lp';
  elsif p_action = 'secs' then
    st := st || jsonb_build_object('secs', secs);
  elsif not coalesce((st ->> 'on')::boolean, false) then
    return jsonb_build_object('ok', false, 'error', 'off');
  elsif p_action = 'next' then
    if ph = 'q' and nowm <= (st ->> 't1')::bigint then return jsonb_build_object('ok', false, 'error', 'running'); end if;
    if i + 1 >= n then
      st := st || jsonb_build_object('phase', 'end', 'n', n);
    else
      st := st || jsonb_build_object('phase', 'q', 'i', i + 1, 'n', n, 'secs', secs, 't0', nowm, 't1', nowm + secs * 1000);
    end if;
  elsif p_action = 'reveal' then
    if ph = 'q' then st := st || jsonb_build_object('phase', 'reveal', 't1', least((st ->> 't1')::bigint, nowm)); end if;
  elsif p_action = 'end' then
    st := st || jsonb_build_object('phase', 'end');
  elsif p_action = 'close' then
    st := st || jsonb_build_object('on', false, 'phase', 'off');
  else
    return jsonb_build_object('ok', false, 'error', 'action');
  end if;

  st := st || jsonb_build_object('updatedAt', public.now_iso());
  insert into public.records(workspace_id, col, id, data) values (p_ws, 'plays', 'LIVE', st)
    on conflict (workspace_id, col, id) do update set data = excluded.data;
  return jsonb_build_object('ok', true, 'state', st);
end $$;
revoke all on function public.game_host(uuid, text, int) from public, anon;
grant execute on function public.game_host(uuid, text, int) to authenticated;

/* ---- everyone (phones and the big screen): the room as it is now ---- */
create or replace function public.game_live(p_token text, p_play text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare ws uuid; s jsonb; st jsonb; qs jsonb; q jsonb; nowm bigint := public.live_now_ms(); ph text; i int; sess text;
  res jsonb; me jsonb; nchoice int; right_i int; dist jsonb; my_pts int; my_points int; rnk int; tot int;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  st := public.live_state(ws);
  if st is null or not coalesce((st ->> 'on')::boolean, false) then return jsonb_build_object('ok', true, 'on', false, 'now', nowm); end if;
  select settings into s from public.workspaces where id = ws;
  qs := coalesce(s -> 'game' -> 'questions', '[]'::jsonb);
  sess := st ->> 'session';
  i := coalesce((st ->> 'i')::int, -1);
  ph := st ->> 'phase';
  if ph = 'q' and nowm > (st ->> 't1')::bigint + 300 then ph := 'reveal'; end if;   -- time is up: the answer shows by itself
  if ph in ('q', 'reveal') and (i < 0 or i >= jsonb_array_length(qs)) then ph := 'end'; end if;

  select count(*) into tot from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp' and r.data ->> 'session' = sess;
  res := jsonb_build_object('ok', true, 'on', true, 'session', sess, 'phase', ph, 'i', i, 'n', jsonb_array_length(qs),
    'secs', (st ->> 'secs')::int, 't0', st -> 't0', 't1', st -> 't1', 'now', nowm, 'joined', tot,
    'title', coalesce(s -> 'game' ->> 'title', ''), 'prize', coalesce(s -> 'game' ->> 'prize', ''),
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''));

  if ph = 'lobby' then
    res := res || jsonb_build_object('names', coalesce((select jsonb_agg(x.nm) from (select r.data ->> 'name' nm from public.records r
      where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp' and r.data ->> 'session' = sess
      order by r.created_at desc limit 60) x), '[]'::jsonb));
  end if;

  if ph in ('q', 'reveal') then
    q := qs -> i;
    nchoice := greatest(jsonb_array_length(coalesce(q -> 'choices', '[]'::jsonb)), 2);
    res := res || jsonb_build_object('q', jsonb_build_object('q', q ->> 'q', 'who', q ->> 'who', 'choices', q -> 'choices'),
      'answered', (select count(*) from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
        and r.data ->> 'session' = sess and (r.data -> 'locked') ? i::text));
    if ph = 'reveal' then
      right_i := case when (q ->> 'answer') ~ '^\d{1,2}$' then (q ->> 'answer')::int else null end;
      select coalesce(jsonb_agg(c order by k), '[]'::jsonb) into dist from (
        select k, (select count(*) from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
          and r.data ->> 'session' = sess and r.data -> 'locked' ->> i::text = k::text) c
        from generate_series(0, nchoice - 1) k) t;
      res := res || jsonb_build_object('answer', right_i, 'note', coalesce(public.clean_text(q ->> 'note', 300), ''), 'dist', dist);
    end if;
  end if;

  if ph in ('reveal', 'end') then
    res := res || jsonb_build_object('top', coalesce((select jsonb_agg(jsonb_build_object('name', x.nm, 'points', x.pt, 'score', x.sc)) from (
      select r.data ->> 'name' nm, coalesce((r.data ->> 'points')::int, 0) pt, coalesce((r.data ->> 'score')::int, 0) sc
      from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp' and r.data ->> 'session' = sess
      order by coalesce((r.data ->> 'points')::int, 0) desc, r.created_at asc limit case when ph = 'end' then 10 else 5 end) x), '[]'::jsonb));
  end if;

  if coalesce(p_play, '') ~ '^[a-z0-9]{16,32}$' then
    select r.data into me from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = 'l' || p_play;
    if me is not null and me ->> 'session' = sess then
      my_points := coalesce((me ->> 'points')::int, 0);
      my_pts := coalesce((me -> 'pts' ->> i::text)::int, 0);
      if ph = 'q' then
        -- while the question is open the phone learns only that its answer is in, not whether it was right
        res := res || jsonb_build_object('me', jsonb_build_object('name', me ->> 'name', 'points', my_points - my_pts,
          'choice', me -> 'locked' -> i::text));
      else
        select count(*) + 1 into rnk from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
          and r.data ->> 'session' = sess and coalesce((r.data ->> 'points')::int, 0) > my_points;
        res := res || jsonb_build_object('me', jsonb_build_object('name', me ->> 'name', 'points', my_points,
          'score', coalesce((me ->> 'score')::int, 0), 'rank', rnk,
          'choice', case when ph = 'reveal' then me -> 'locked' -> i::text else null end,
          'pts', case when ph = 'reveal' then my_pts else null end));
      end if;
    end if;
  end if;
  return res;
end $$;
revoke all on function public.game_live(text, text) from public;
grant execute on function public.game_live(text, text) to anon, authenticated;

/* ---- a phone joins the room with a name for the scoreboard ---- */
create or replace function public.game_live_join(p_token text, p_play text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; st jsonb; nm text; sess text; rid text; d jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p_play, '') !~ '^[a-z0-9]{16,32}$' then return jsonb_build_object('ok', false, 'error', 'play'); end if;
  st := public.live_state(ws);
  if st is null or not coalesce((st ->> 'on')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if st ->> 'phase' = 'end' then return jsonb_build_object('ok', false, 'error', 'ended'); end if;
  nm := public.clean_text(p_name, 40);
  if char_length(nm) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  sess := st ->> 'session';
  rid := 'l' || p_play;
  select r.data into d from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = rid for update;
  if d is not null and d ->> 'session' = sess then
    return jsonb_build_object('ok', true, 'name', d ->> 'name');                 -- already in: keep the first name
  end if;
  if exists (select 1 from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
      and r.data ->> 'session' = sess and lower(r.data ->> 'name') = lower(nm)) then
    return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  if (select count(*) from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp' and r.data ->> 'session' = sess) >= 400
    or (select count(*) from public.records where workspace_id = ws and col = 'plays') > 3000
    then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  insert into public.records(workspace_id, col, id, data) values (ws, 'plays', rid, jsonb_build_object(
    'id', rid, 'pending', true, 'kind', 'lp', 'session', sess, 'name', nm, 'locked', '{}'::jsonb, 'ms', '{}'::jsonb, 'pts', '{}'::jsonb,
    'points', 0, 'score', 0, 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()))
    on conflict (workspace_id, col, id) do update set data = excluded.data;
  return jsonb_build_object('ok', true, 'name', nm);
end $$;
revoke all on function public.game_live_join(text, text, text) from public;
grant execute on function public.game_live_join(text, text, text) to anon, authenticated;

/* ---- a phone answers the open question: once, inside the time window; the reply never says right or wrong ---- */
create or replace function public.game_live_answer(p_token text, p_play text, p_i int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; st jsonb; s jsonb; q jsonb; d jsonb; rid text; nowm bigint := public.live_now_ms(); t0 bigint; t1 bigint;
  el int; pts int := 0; ok boolean; right_i int; lk jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p_play, '') !~ '^[a-z0-9]{16,32}$' then return jsonb_build_object('ok', false, 'error', 'play'); end if;
  st := public.live_state(ws);
  if st is null or not coalesce((st ->> 'on')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if st ->> 'phase' <> 'q' or p_i is distinct from (st ->> 'i')::int then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  t0 := (st ->> 't0')::bigint; t1 := (st ->> 't1')::bigint;
  if nowm > t1 + 1500 then return jsonb_build_object('ok', false, 'error', 'late'); end if;    -- a little grace for the network
  select settings into s from public.workspaces where id = ws;
  q := coalesce(s -> 'game' -> 'questions', '[]'::jsonb) -> p_i;
  if q is null then return jsonb_build_object('ok', false, 'error', 'question'); end if;
  if p_choice is null or p_choice < 0 or p_choice >= greatest(jsonb_array_length(coalesce(q -> 'choices', '[]'::jsonb)), 2) then
    return jsonb_build_object('ok', false, 'error', 'choice'); end if;

  rid := 'l' || p_play;
  select r.data into d from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = rid for update;
  if d is null or d ->> 'session' is distinct from st ->> 'session' then return jsonb_build_object('ok', false, 'error', 'join'); end if;
  lk := case when jsonb_typeof(d -> 'locked') = 'object' then d -> 'locked' else '{}'::jsonb end;
  if lk ? p_i::text then return jsonb_build_object('ok', true, 'choice', (lk ->> p_i::text)::int); end if;

  el := greatest(0, least(nowm, t1) - t0)::int;
  right_i := case when (q ->> 'answer') ~ '^\d{1,2}$' then (q ->> 'answer')::int else null end;
  ok := right_i is not null and p_choice = right_i;
  if ok then pts := round(1000 * (1 - least(1.0, el::numeric / greatest(1, t1 - t0)) / 2))::int; end if;
  update public.records set data = d || jsonb_build_object(
      'locked', lk || jsonb_build_object(p_i::text, p_choice),
      'ms', coalesce(d -> 'ms', '{}'::jsonb) || jsonb_build_object(p_i::text, el),
      'pts', coalesce(d -> 'pts', '{}'::jsonb) || jsonb_build_object(p_i::text, pts),
      'points', coalesce((d ->> 'points')::int, 0) + pts,
      'score', coalesce((d ->> 'score')::int, 0) + case when ok then 1 else 0 end,
      'updatedAt', public.now_iso())
    where workspace_id = ws and col = 'plays' and id = rid;
  return jsonb_build_object('ok', true, 'choice', p_choice);
end $$;
revoke all on function public.game_live_answer(text, text, int, int) from public;
grant execute on function public.game_live_answer(text, text, int, int) to anon, authenticated;
