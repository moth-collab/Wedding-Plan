/* ---------- guest game: right or wrong after every question ----------
   The redesigned quiz tells a guest straight after each answer whether it was right, and which choice was.
   To keep the scoreboard honest, game_answer() locks a play's answer to a question the first time it is given
   and only then reveals the right choice; asking again returns the locked answer, never a second try.

   The play in progress is a 'plays' record with id 'g' || <play id from the page> and data.pending = true,
   holding the locked answers as {"<question index>": <choice>}. submit_game() scores a play from those locked
   answers and turns the record into the finished play. game_board() and the rank skip pending plays.
   Calls without a play id keep the old behaviour (score the answers sent at the end). */

create or replace function public.game_answer(p_token text, p_play text, p_i int, p_choice int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; s jsonb; qs jsonb; q jsonb; rid text; d jsonb; ans jsonb; locked int; right_i int;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if coalesce(p_play, '') !~ '^[a-z0-9]{16,32}$' then return jsonb_build_object('ok', false, 'error', 'play'); end if;
  select settings into s from public.workspaces where id = ws;
  if not coalesce((s -> 'game' ->> 'open')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  qs := coalesce(s -> 'game' -> 'questions', '[]'::jsonb);
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(qs) then return jsonb_build_object('ok', false, 'error', 'question'); end if;
  q := qs -> p_i;
  if p_choice is null or p_choice < 0 or p_choice >= greatest(jsonb_array_length(coalesce(q -> 'choices', '[]'::jsonb)), 2) then
    return jsonb_build_object('ok', false, 'error', 'choice'); end if;
  rid := 'g' || p_play;

  select r.data into d from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = rid for update;
  if d is null then
    if (select count(*) from public.records where workspace_id = ws and col = 'plays' and created_at > now() - interval '10 minutes') > 240
      or (select count(*) from public.records where workspace_id = ws and col = 'plays') > 3000
      then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    insert into public.records(workspace_id, col, id, data) values (ws, 'plays', rid, jsonb_build_object(
      'id', rid, 'pending', true, 'locked', '{}'::jsonb, 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()))
      on conflict (workspace_id, col, id) do nothing;
    select r.data into d from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = rid for update;
  end if;
  if not coalesce((d ->> 'pending')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'done'); end if;

  ans := case when jsonb_typeof(d -> 'locked') = 'object' then d -> 'locked' else '{}'::jsonb end;
  if (ans ->> p_i::text) ~ '^\d{1,2}$' then
    locked := (ans ->> p_i::text)::int;
  else
    locked := p_choice;
    update public.records set data = d || jsonb_build_object('locked', ans || jsonb_build_object(p_i::text, p_choice), 'updatedAt', public.now_iso())
      where workspace_id = ws and col = 'plays' and id = rid;
  end if;
  right_i := case when (q ->> 'answer') ~ '^\d{1,2}$' then (q ->> 'answer')::int else null end;
  return jsonb_build_object('ok', true, 'i', p_i, 'choice', locked, 'answer', right_i,
    'correct', right_i is not null and locked = right_i, 'note', coalesce(public.clean_text(q ->> 'note', 300), ''));
end $$;

create or replace function public.submit_game(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; s jsonb; qs jsonb; nm text; ans jsonb; score int := 0; total int; i int; prev record; pid text; ms int; rnk int;
  play text; rid text; d jsonb; lk jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into s from public.workspaces where id = ws;
  if not coalesce((s -> 'game' ->> 'open')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  nm := public.clean_text(p ->> 'name', 40);
  if char_length(nm) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  qs := coalesce(s -> 'game' -> 'questions', '[]'::jsonb);
  total := jsonb_array_length(qs);

  -- a play answered question by question: score only what game_answer() locked
  play := coalesce(p ->> 'play', '');
  if play ~ '^[a-z0-9]{16,32}$' then
    rid := 'g' || play;
    select r.data into d from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id = rid for update;
    if d is not null and not coalesce((d ->> 'pending')::boolean, false) then
      return jsonb_build_object('ok', true, 'again', true, 'score', (d ->> 'score')::int, 'total', (d ->> 'total')::int);
    end if;
  else
    rid := null; d := null;
  end if;

  if d is null then
    if (select count(*) from public.records where workspace_id = ws and col = 'plays' and created_at > now() - interval '10 minutes') > 120
      or (select count(*) from public.records where workspace_id = ws and col = 'plays') > 3000
      then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  end if;

  if d is not null then
    lk := case when jsonb_typeof(d -> 'locked') = 'object' then d -> 'locked' else '{}'::jsonb end;
    ans := '[]'::jsonb;
    for i in 0 .. total - 1 loop
      ans := ans || jsonb_build_array(case when (lk ->> i::text) ~ '^\d{1,2}$' then to_jsonb((lk ->> i::text)::int) else 'null'::jsonb end);
    end loop;
  else
    ans := case when jsonb_typeof(p -> 'answers') = 'array' then p -> 'answers' else '[]'::jsonb end;
  end if;
  for i in 0 .. total - 1 loop
    if (ans ->> i) ~ '^\d{1,2}$' and (ans ->> i)::int = (qs -> i ->> 'answer')::int then score := score + 1; end if;
  end loop;
  ms := case when coalesce(p ->> 'ms', '') ~ '^\d{1,7}$' then least(3600000, (p ->> 'ms')::int) else 0 end;

  -- one play per display name: a repeat returns the first result instead of overwriting it
  select r.id, r.data into prev from public.records r where r.workspace_id = ws and r.col = 'plays'
    and not coalesce((r.data ->> 'pending')::boolean, false) and lower(r.data ->> 'name') = lower(nm) limit 1;
  if prev.id is not null then
    if d is not null then delete from public.records where workspace_id = ws and col = 'plays' and id = rid; end if;
    return jsonb_build_object('ok', true, 'again', true, 'score', (prev.data ->> 'score')::int, 'total', (prev.data ->> 'total')::int);
  end if;

  if d is not null then
    pid := rid;
    update public.records set data = jsonb_build_object(
      'id', pid, 'name', nm, 'score', score, 'total', total, 'ms', ms, 'answers', ans,
      'at', public.now_iso(), 'createdAt', coalesce(d ->> 'createdAt', public.now_iso()), 'updatedAt', public.now_iso())
      where workspace_id = ws and col = 'plays' and id = pid;
  else
    pid := 'p' || lower(public.gen_code(12));
    insert into public.records(workspace_id, col, id, data) values (ws, 'plays', pid, jsonb_build_object(
      'id', pid, 'name', nm, 'score', score, 'total', total, 'ms', ms, 'answers', ans,
      'at', public.now_iso(), 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()));
  end if;
  select count(*) + 1 into rnk from public.records r where r.workspace_id = ws and r.col = 'plays' and r.id <> pid
    and not coalesce((r.data ->> 'pending')::boolean, false)
    and ((r.data ->> 'score')::int > score or ((r.data ->> 'score')::int = score and (r.data ->> 'ms')::int < ms));
  return jsonb_build_object('ok', true, 'score', score, 'total', total, 'rank', rnk);
end $$;

create or replace function public.game_board(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by (x ->> 'score')::int desc, (x ->> 'ms')::int asc), '[]'::jsonb) from (
    select jsonb_build_object('name', r.data ->> 'name', 'score', (r.data ->> 'score')::int, 'total', (r.data ->> 'total')::int, 'ms', coalesce((r.data ->> 'ms')::int, 0)) x
    from public.records r
    where r.workspace_id = public.ws_by_token(p_token) and r.col = 'plays'
      and not coalesce((r.data ->> 'pending')::boolean, false)
    order by (r.data ->> 'score')::int desc, coalesce((r.data ->> 'ms')::int, 0) asc
    limit 10) t;
$$;

revoke all on function public.game_answer(text, text, int, int) from public;
grant execute on function public.game_answer(text, text, int, int) to anon, authenticated;
