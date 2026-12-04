-- New collection "prospects": people the couple would like to invite, before they go on the guest list.
-- Same records table and RLS as every other collection; only the allowed `col` values grow by one.

alter table public.records drop constraint records_col_check;
alter table public.records add constraint records_col_check check (col = any (array[
  'tasks','expenses','vendors','guests','events','ideas','polls','memories','quests','answers',
  'activity','wday','gifts','wishes','plays','prospects'
]::text[]));
