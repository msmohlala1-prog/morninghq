-- One record per scheduled dose, dated in the circle's own time zone.
begin;

create or replace function public.is_time_zone(name text)
returns boolean
language plpgsql immutable set search_path = ''
as $$
begin
  perform timestamptz '2026-01-01 00:00:00+00' at time zone name;
  return true;
exception when others then
  return false;
end;
$$;

-- Empty until an admin sets it; the app then uses the viewer's own time zone.
alter table public.care_circles
  add column if not exists time_zone text check (time_zone is null or public.is_time_zone(time_zone));

-- Day for weekly medicines: 0 is Sunday.
alter table public.medications
  add column if not exists weekday smallint check (weekday between 0 and 6);

-- dose_time is the scheduled time ("08:00"), or empty for as-needed doses.
-- An undone entry is kept as history.
alter table public.medication_logs
  add column if not exists dose_time text check (dose_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column if not exists undone_at timestamptz,
  add column if not exists undone_by uuid references public.profiles(id);

-- Two relatives cannot both record the same scheduled dose.
create unique index if not exists medication_logs_one_per_dose
  on public.medication_logs (medication_id, log_date, dose_time)
  where undone_at is null and dose_time is not null;

create index if not exists medication_logs_circle_day
  on public.medication_logs (circle_id, log_date);

-- Entries are signed by the person making them, for a medicine in that circle.
drop policy if exists "Circle members can log medications" on public.medication_logs;
create policy "Circle members can log medications"
  on public.medication_logs for insert to authenticated
  with check (
    logged_by = (select auth.uid())
    and undone_at is null and undone_by is null
    and circle_id in (select public.get_my_circle_ids())
    and exists (
      select 1 from public.medications m
      where m.id = medication_logs.medication_id and m.circle_id = medication_logs.circle_id
    )
  );

create or replace function public.undo_medication_log(log_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.medication_logs
  set undone_at = now(), undone_by = auth.uid()
  where id = log_id
    and undone_at is null
    and circle_id in (select circle_id from public.circle_members where user_id = auth.uid());
  return found;
end;
$$;

revoke execute on function public.undo_medication_log(uuid) from public, anon;
grant execute on function public.undo_medication_log(uuid) to authenticated;

commit;
