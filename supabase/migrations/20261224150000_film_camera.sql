-- The film camera (cam/): guests take a roll of 12 on the wedding day, nobody sees the pictures until the evening, then
-- everyone sees all of them together on the thank-you card.
--
-- settings.film = {on, id, shots, openAt 'YYYY-MM-DDTHH:MM' (Bangkok), tryUntil (ISO, a rehearsal before the day)}
-- One shot = one record in the new collection `film`: {id, roll, name, at, w, h, hidden}; its two files are
--   film/<settings.film.id>/<shot id>-l.jpg (large) and -s.jpg (small).
--
-- Who can do what
--   guests (anon, with the invitation's token)  film_info, film_add, film_album; put exactly the two files of a shot they have just registered
--   the couple (members)                        see, hide and delete everything
-- The bucket is public, which on Supabase means: whoever has a picture's full address can open it, and nobody can list the bucket.
-- Addresses hold two random ids (36 characters) and are handed out only by film_album, after the opening time and never for a hidden
-- picture. The folder is its own random id, so a picture's address never gives away the invitation's token.

alter table public.records drop constraint records_col_check;
alter table public.records add constraint records_col_check check (col = any (array[
  'tasks','expenses','vendors','guests','events','ideas','polls','memories','quests','answers','activity','wday','gifts','wishes','plays','prospects','film']));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('film', 'film', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

/* ---------- helpers (not callable from the API) ---------- */
create or replace function public.film_time(p text) returns timestamptz
language plpgsql stable set search_path = '' as $$
begin
  if coalesce(p, '') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}' then return null; end if;
  if p ~ '(Z|[+-]\d{2}:?\d{2})$' then return p::timestamptz; end if;
  return left(p, 16)::timestamp at time zone 'Asia/Bangkok';
exception when others then return null;
end $$;

/* everything the three functions need to know about the camera, worked out in one place */
create or replace function public.film_state(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s jsonb; f jsonb; d0 timestamptz; op timestamptz; tr timestamptz; n int;
begin
  select settings into s from public.workspaces where id = p_ws;
  f := case when jsonb_typeof(s -> 'film') = 'object' then s -> 'film' else '{}'::jsonb end;
  d0 := public.film_time(coalesce(s ->> 'weddingDate', '') || 'T00:00');
  op := coalesce(public.film_time(f ->> 'openAt'), d0 + interval '19 hours');
  tr := public.film_time(f ->> 'tryUntil');
  n := case when coalesce(f ->> 'shots', '') ~ '^\d{1,2}$' then least(greatest((f ->> 'shots')::int, 1), 36) else 12 end;
  return jsonb_build_object(
    'dir', case when coalesce(f ->> 'id', '') ~ '^[a-z0-9]{16}$' then f ->> 'id' else '' end,
    'on', coalesce(f ->> 'on', '') = 'true' and coalesce(f ->> 'id', '') ~ '^[a-z0-9]{16}$',
    'shots', n,
    'early', coalesce(now() < d0, true) and not coalesce(now() < tr, false),
    'late', coalesce(now() >= d0 + interval '3 days', false),
    'shown', coalesce(now() >= op, false),
    'openAt', coalesce(to_char(op at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), ''));
end $$;

create or replace function public.film_upload_ok(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ '^[a-z0-9]{16}/f[a-z0-9]{20}-[ls]\.jpg$'
     and exists (select 1 from public.workspaces w
       join public.records r on r.workspace_id = w.id and r.col = 'film' and r.id = substr(p_name, 18, 21)
      where w.settings -> 'film' ->> 'id' = left(p_name, 16) and r.created_at > now() - interval '3 days');
$$;
create or replace function public.film_member(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select public.is_member(w.id) from public.workspaces w
    where w.settings -> 'film' ->> 'id' = (storage.foldername(p_name))[1] limit 1), false);
$$;

/* ---------- guests ---------- */
create or replace function public.film_info(p_token text, p_roll text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; st jsonb; roll text := lower(coalesce(p_roll, ''));
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  st := public.film_state(ws);
  return (st - 'dir') || jsonb_build_object('ok', true, 'now', public.now_iso(),
    'used', (select count(*) from public.records r where r.workspace_id = ws and r.col = 'film' and r.data ->> 'roll' = roll and roll <> ''),
    'total', (select count(*) from public.records r where r.workspace_id = ws and r.col = 'film' and coalesce(r.data ->> 'hidden', '') <> 'true'));
end $$;

/* registers one shot and answers where its files go. Sending the same shot again (no signal the first time) uses no extra frame. */
create or replace function public.film_add(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ws uuid; st jsonb; sid text := lower(coalesce(p ->> 'id', '')); roll text := lower(coalesce(p ->> 'roll', '')); n int; have text; nm text;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  if sid !~ '^f[a-z0-9]{20}$' or roll !~ '^[a-z0-9]{8,40}$' then return jsonb_build_object('ok', false, 'error', 'data'); end if;
  st := public.film_state(ws);
  select r.data ->> 'roll' into have from public.records r where r.workspace_id = ws and r.col = 'film' and r.id = sid;
  if have is not null and have <> roll then return jsonb_build_object('ok', false, 'error', 'data'); end if;
  if have is null then
    if not (st ->> 'on')::boolean then return jsonb_build_object('ok', false, 'error', 'off'); end if;
    if (st ->> 'early')::boolean then return jsonb_build_object('ok', false, 'error', 'early'); end if;
    if (st ->> 'late')::boolean then return jsonb_build_object('ok', false, 'error', 'late'); end if;
    perform pg_advisory_xact_lock(hashtextextended('film:' || ws::text, 0));   -- two taps at once must not share the last frame
    select count(*) into n from public.records r where r.workspace_id = ws and r.col = 'film' and r.data ->> 'roll' = roll;
    if n >= (st ->> 'shots')::int then return jsonb_build_object('ok', false, 'error', 'full', 'used', n); end if;
    if (select count(*) from public.records r where r.workspace_id = ws and r.col = 'film') >= 1200
      or (select count(*) from public.records r where r.workspace_id = ws and r.col = 'film' and r.created_at > now() - interval '1 minute') > 150
      then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    nm := public.clean_text(p ->> 'name', 40);
    insert into public.records(workspace_id, col, id, data) values (ws, 'film', sid, jsonb_build_object('id', sid, 'roll', roll, 'name', nm,
      'w', case when coalesce(p ->> 'w', '') ~ '^\d{2,4}$' then (p ->> 'w')::int else 1200 end,
      'h', case when coalesce(p ->> 'h', '') ~ '^\d{2,4}$' then (p ->> 'h')::int else 1600 end,
      'at', public.now_iso(), 'createdAt', public.now_iso(), 'updatedAt', public.now_iso()));
  end if;
  select count(*) into n from public.records r where r.workspace_id = ws and r.col = 'film' and r.data ->> 'roll' = roll;
  return jsonb_build_object('ok', true, 'dir', st ->> 'dir', 'used', n, 'shots', (st ->> 'shots')::int);
end $$;

/* the album: only the number of pictures before the opening time, all of them (but the hidden ones) after it */
create or replace function public.film_album(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; st jsonb; n int;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  st := public.film_state(ws);
  select count(*) into n from public.records r where r.workspace_id = ws and r.col = 'film' and coalesce(r.data ->> 'hidden', '') <> 'true';
  if not (st ->> 'on')::boolean then return jsonb_build_object('ok', true, 'on', false, 'shown', false, 'total', 0); end if;
  if not (st ->> 'shown')::boolean then
    return jsonb_build_object('ok', true, 'on', true, 'shown', false, 'openAt', st ->> 'openAt', 'total', n, 'now', public.now_iso()); end if;
  return jsonb_build_object('ok', true, 'on', true, 'shown', true, 'openAt', st ->> 'openAt', 'dir', st ->> 'dir', 'total', n, 'now', public.now_iso(),
    'shots', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', coalesce(r.data ->> 'name', ''), 'at', r.data ->> 'at', 'w', r.data -> 'w', 'h', r.data -> 'h') order by r.data ->> 'at')
      from public.records r where r.workspace_id = ws and r.col = 'film' and coalesce(r.data ->> 'hidden', '') <> 'true'
       and exists (select 1 from storage.objects o where o.bucket_id = 'film' and o.name = (st ->> 'dir') || '/' || r.id || '-l.jpg')), '[]'::jsonb));
end $$;

revoke all on function public.film_time(text) from public, anon, authenticated;
revoke all on function public.film_state(uuid) from public, anon, authenticated;
revoke all on function public.film_upload_ok(text) from public;
revoke all on function public.film_member(text) from public, anon;
revoke all on function public.film_info(text, text) from public;
revoke all on function public.film_add(text, jsonb) from public;
revoke all on function public.film_album(text) from public;
grant execute on function public.film_upload_ok(text) to anon, authenticated;
grant execute on function public.film_member(text) to authenticated;
grant execute on function public.film_info(text, text) to anon, authenticated;
grant execute on function public.film_add(text, jsonb) to anon, authenticated;
grant execute on function public.film_album(text) to anon, authenticated;

/* no read policy for guests on purpose: that is what keeps the bucket from being listed */
create policy film_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'film' and public.film_upload_ok(name));
create policy film_select on storage.objects for select to authenticated
  using (bucket_id = 'film' and public.film_member(name));
create policy film_delete on storage.objects for delete to authenticated
  using (bucket_id = 'film' and public.film_member(name));
