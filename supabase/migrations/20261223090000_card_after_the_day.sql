-- The invitation turns into a thank-you card the day after the wedding. invite_content now also returns
--   thanks    the couple's own thank-you letter (settings.invite.thanks; the English one travels inside `en`), and
--   albumUrl  settings.albumUrl, only from the day after the wedding (Bangkok time), so the link is never out early.
-- Everything else is unchanged from 20261211120000.

create or replace function public.invite_content(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; st jsonb; inv jsonb; res jsonb; sched jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null then return jsonb_build_object('ok', false, 'error', 'link'); end if;
  select settings into st from public.workspaces where id = ws;
  inv := st -> 'invite';
  res := case when jsonb_typeof(inv) = 'object' then coalesce((select jsonb_object_agg(k, v) from jsonb_each(inv) e(k, v)
    where k in ('heroMessage', 'welcome', 'thanks', 'faq', 'contacts', 'getThere', 'theme', 'en', 'updatedAt')), '{}'::jsonb) else '{}'::jsonb end;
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

revoke all on function public.invite_content(text) from public;
grant execute on function public.invite_content(text) to anon, authenticated;
