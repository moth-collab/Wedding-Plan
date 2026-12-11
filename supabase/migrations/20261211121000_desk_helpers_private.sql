-- desk_ws and desk_int are helpers for the desk RPCs only. Supabase's default privileges grant EXECUTE on new public
-- functions to anon and authenticated directly, so "revoke ... from public" alone left them callable through the API.
revoke execute on function public.desk_ws(text) from anon, authenticated;
revoke execute on function public.desk_int(text) from anon, authenticated;
