-- On the wedding day (Bangkok date) a guest's own card also tells them their table.
-- guest_card() gains one field, `table`, the text the couple keeps on the guest in the seating chart. It is left out
-- on every other day, for guests who declined, and when no table is set, so the plan can change freely until the day.
-- Everything else is unchanged from 20261203120000: still one guest by their own key, never an email or a phone number.

create or replace function public.guest_card(p_token text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ws uuid; d jsonb; wd text; res jsonb;
begin
  ws := public.ws_by_token(p_token);
  if ws is null or lower(coalesce(p_key,'')) !~ '^[a-z0-9]{8,40}$' then return jsonb_build_object('ok', false); end if;
  select r.data into d from public.records r
   where r.workspace_id = ws and r.col = 'guests' and r.data ->> 'key' = lower(p_key) limit 1;
  if d is null then return jsonb_build_object('ok', false); end if;
  res := jsonb_build_object('ok', true,
    'name', coalesce(d ->> 'name', ''), 'callName', coalesce(d ->> 'callName', ''), 'side', coalesce(d ->> 'side', ''),
    'rsvp', case when d ->> 'rsvp' in ('yes','no','maybe') then d ->> 'rsvp' else '' end,
    'plus', case when coalesce(d ->> 'plus','') ~ '^\d{1,3}$' then (d ->> 'plus')::int else 0 end,
    'plusMax', case when coalesce(d ->> 'plusMax','') ~ '^\d{1,2}$' then (d ->> 'plusMax')::int else null end,
    'diet', coalesce(d ->> 'diet', ''), 'rsvpAt', coalesce(d ->> 'rsvpAt', ''));
  select settings ->> 'weddingDate' into wd from public.workspaces where id = ws;
  if wd = to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD') and coalesce(d ->> 'rsvp', '') <> 'no'
    and trim(coalesce(d ->> 'table', '')) <> '' then
    res := res || jsonb_build_object('table', left(trim(d ->> 'table'), 20));
  end if;
  return res;
end $$;

revoke all on function public.guest_card(text, text) from public;
grant execute on function public.guest_card(text, text) to anon, authenticated;
