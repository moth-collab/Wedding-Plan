-- The card's hours and the save-the-date switch are set in the app, the quiz speaks English, and an iPhone gets a calendar file with the right hours.
--
-- invite_content  also returns `endTime` ("HH:MM", when the day ends) and `save` (true while guests get the short save-the-date card). invite_open passes both on.
-- get_game        also returns the English words of the quiz (titleEn, prizeEn, and per question qEn, choicesEn) and `about` ("gk" = a general-knowledge question);
--                 `who` is now true / false instead of the text "true" / "false" (a page that took any text for yes showed the two names as the only answers
--                 to every question), and the questions keep their order by rule, because answers are locked by their place. Still never an answer.
-- game_answer, game_live   also return the English note, and only where the Thai one is already returned: once that question's answer is out.
-- Everything else in these functions is unchanged.
--
-- wedding_ics     new. An iPhone opens "Add to Calendar" only for a file from a real address, and the file on the site (rsvp/wedding.ics) has the hours it was
--                 written with. When the couple set other hours, the card asks this function for a file with them:
--                 GET /rest/v1/rpc/wedding_ics?p_token=…&p_start=07:30&p_end=13:00&p_title=…&p_place=…&p_url=…
--                 The date comes from the couple's own settings, the hours have to look like hours, and the only link it writes is one to Google Maps.
--                 It changes nothing and gives away nothing the invitation does not show. A wrong token or a wrong hour is "404".

create or replace function public.invite_content(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; st jsonb; inv jsonb; res jsonb; sched jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into st from public.workspaces where id = ws;
  inv := st -> 'invite';
  res := case when jsonb_typeof(inv) = 'object' then coalesce((select jsonb_object_agg(k, v) from jsonb_each(inv) e(k, v)
    where k in ('heroMessage', 'welcome', 'thanks', 'faq', 'contacts', 'getThere', 'theme', 'photos', 'en', 'endTime', 'save', 'updatedAt')), '{}'::jsonb) else '{}'::jsonb end;
  -- the photo album, once the day is over; text comparison of ISO dates, so a malformed date can never raise
  if coalesce(st ->> 'albumUrl', '') ~* '^https?://' and coalesce(st ->> 'weddingDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
    and to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD') > (st ->> 'weddingDate') then
    res := res || jsonb_build_object('albumUrl', left(st ->> 'albumUrl', 600));
  end if;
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
    'titleEn', coalesce(g ->> 'titleEn', ''), 'prizeEn', coalesce(g ->> 'prizeEn', ''),
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q ->> 'id', 'q', q ->> 'q', 'choices', q -> 'choices', 'who', coalesce(q ->> 'who', '') = 'true',
                             'qEn', coalesce(q ->> 'qEn', ''), 'choicesEn', q -> 'choicesEn', 'about', coalesce(q ->> 'about', '')) order by n)
                           from jsonb_array_elements(coalesce(g -> 'questions', '[]'::jsonb)) with ordinality e(q, n)), '[]'::jsonb));
end $$;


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
    'correct', right_i is not null and locked = right_i, 'note', coalesce(public.clean_text(q ->> 'note', 300), ''),
    'noteEn', coalesce(public.clean_text(q ->> 'noteEn', 300), ''));
end $$;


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
    'titleEn', coalesce(s -> 'game' ->> 'titleEn', ''), 'prizeEn', coalesce(s -> 'game' ->> 'prizeEn', ''),
    'nameA', coalesce(s ->> 'nameA', ''), 'nameB', coalesce(s ->> 'nameB', ''));

  if ph = 'lobby' then
    res := res || jsonb_build_object('names', coalesce((select jsonb_agg(x.nm) from (select r.data ->> 'name' nm from public.records r
      where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp' and r.data ->> 'session' = sess
      order by r.created_at desc limit 60) x), '[]'::jsonb));
  end if;

  if ph in ('q', 'reveal') then
    q := qs -> i;
    nchoice := greatest(jsonb_array_length(coalesce(q -> 'choices', '[]'::jsonb)), 2);
    res := res || jsonb_build_object('q', jsonb_build_object('q', q ->> 'q', 'who', q ->> 'who', 'choices', q -> 'choices',
        'qEn', coalesce(q ->> 'qEn', ''), 'choicesEn', q -> 'choicesEn', 'about', coalesce(q ->> 'about', '')),
      'answered', (select count(*) from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
        and r.data ->> 'session' = sess and (r.data -> 'locked') ? i::text));
    if ph = 'reveal' then
      right_i := case when (q ->> 'answer') ~ '^\d{1,2}$' then (q ->> 'answer')::int else null end;
      select coalesce(jsonb_agg(c order by k), '[]'::jsonb) into dist from (
        select k, (select count(*) from public.records r where r.workspace_id = ws and r.col = 'plays' and r.data ->> 'kind' = 'lp'
          and r.data ->> 'session' = sess and r.data -> 'locked' ->> i::text = k::text) c
        from generate_series(0, nchoice - 1) k) t;
      res := res || jsonb_build_object('answer', right_i, 'note', coalesce(public.clean_text(q ->> 'note', 300), ''),
        'noteEn', coalesce(public.clean_text(q ->> 'noteEn', 300), ''), 'dist', dist);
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


-- PostgREST: a function that returns the domain "*/*" sends its bytes as they are, with the Content-Type the function names
create domain public."*/*" as bytea;

create or replace function public.wedding_ics(p_token text, p_start text, p_end text, p_title text default '', p_place text default '', p_url text default '',
  "openExternalBrowser" text default null) returns public."*/*"   -- the last one is LINE's own sign to open a link outside; it only has to be let through
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; d text; u text := ''; f text := 'YYYYMMDD"T"HH24MISS"Z"'; hm text := '^([01]\d|2[0-3]):[0-5]\d$'; l text[]; body text;
begin
  ws := public.ws_by_token(p_token);
  if ws is not null then select settings ->> 'weddingDate' into d from public.workspaces where id = ws; end if;
  if coalesce(d, '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(p_start, '') !~ hm or coalesce(p_end, '') !~ hm or p_end <= p_start then
    raise sqlstate 'PT404' using message = 'NOT FOUND'; end if;
  if p_url ~ '^https://(www\.google\.com/maps|maps\.google\.com|maps\.app\.goo\.gl)[/?][^[:space:][:cntrl:]]*$' and char_length(p_url) <= 600 then u := p_url; end if;
  -- times in Bangkok are UTC + 7 all year; the later SEQUENCE lets this entry take the place of the save-the-date with the same UID
  l := array['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OUR DAY//RSVP//TH', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:ourday-' || d || '@rsvp', 'SEQUENCE:1',
    'DTSTAMP:' || to_char(now() at time zone 'utc', f),
    'DTSTART:' || to_char((d || ' ' || p_start)::timestamp - interval '7 hours', f),
    'DTEND:' || to_char((d || ' ' || p_end)::timestamp - interval '7 hours', f),
    'SUMMARY:' || regexp_replace(coalesce(public.clean_text(p_title, 120), ''), '([\\,;])', '\\\1', 'g'),
    'LOCATION:' || regexp_replace(coalesce(public.clean_text(p_place, 160), ''), '([\\,;])', '\\\1', 'g')];
  if u <> '' then l := l || array['DESCRIPTION:' || regexp_replace(u, '([\\,;])', '\\\1', 'g'), 'URL:' || u]; end if;
  l := l || array['END:VEVENT', 'END:VCALENDAR'];
  -- a line of a calendar file holds at most 75 bytes; a longer one goes on in the next, after a space (24 Thai letters are 72 bytes)
  select string_agg(case when octet_length(x) <= 75 then x else regexp_replace(x, '(.{24})(?=.)', E'\\1\r\n ', 'g') end, E'\r\n' order by n) || E'\r\n'
    into body from unnest(l) with ordinality t(x, n);
  perform set_config('response.headers', '[{"Content-Type":"text/calendar; charset=utf-8"},{"Content-Disposition":"inline; filename=\"wedding.ics\""}]', true);
  return convert_to(body, 'UTF8');
end $$;

revoke all on function public.wedding_ics(text, text, text, text, text, text, text) from public;
grant execute on function public.wedding_ics(text, text, text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
