-- Optional phone reminders for doses nobody has recorded an hour after they were due.
-- Off for everyone until they turn it on for a device. The schedule that runs this
-- is in the next migration.
begin;

-- One row per device and circle. Leaving a circle or deleting an account removes it.
create table if not exists public.reminder_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  circle_id uuid not null,
  -- Only the browsers' own notification services, because the app sends requests here.
  endpoint text not null check (
    length(endpoint) < 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  -- Used while the circle has no time zone of its own.
  time_zone text not null check (public.is_time_zone(time_zone)),
  created_at timestamptz not null default now(),
  unique (endpoint, circle_id),
  foreign key (circle_id, user_id) references public.circle_members(circle_id, user_id) on delete cascade
);

alter table public.reminder_devices enable row level security;
revoke all on public.reminder_devices from public, anon, authenticated;
grant select, delete on public.reminder_devices to authenticated;

create policy "Users can read their own devices"
  on public.reminder_devices for select to authenticated using (user_id = (select auth.uid()));
create policy "Users can remove their own devices"
  on public.reminder_devices for delete to authenticated using (user_id = (select auth.uid()));

-- Not reachable through the app's API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.push_keys (
  only_row boolean primary key default true check (only_row),
  public_key text not null,
  private_key text not null
);
create table if not exists private.reminder_jobs (
  token text primary key,
  created_at timestamptz not null default now(),
  claimed boolean not null default false
);
create table if not exists private.reminders_sent (
  device_id uuid not null references public.reminder_devices(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  day date not null,
  dose_time text not null,
  primary key (device_id, medication_id, day, dose_time)
);
alter table private.push_keys enable row level security;
alter table private.reminder_jobs enable row level security;
alter table private.reminders_sent enable row level security;

-- Null until the first scheduled run has created the keys.
create or replace function public.get_push_key()
returns text
language sql stable security definer set search_path = ''
as $$ select public_key from private.push_keys; $$;

-- A shared browser belongs to whoever turned reminders on last.
create or replace function public.save_reminder_device(
  circle uuid, device_endpoint text, device_p256dh text, device_auth text, device_time_zone text
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to turn on reminders' using errcode = '42501';
  end if;
  delete from public.reminder_devices where endpoint = device_endpoint;
  insert into public.reminder_devices (user_id, circle_id, endpoint, p256dh, auth, time_zone)
  values (auth.uid(), circle, device_endpoint, device_p256dh, device_auth, device_time_zone);
end;
$$;

-- Doses due 1 to 3 hours ago that nobody has recorded and this device hasn't heard about.
-- Yesterday is included for doses shortly before midnight.
create or replace function private.due_reminders()
returns table (device_id uuid, recipient_name text, medication_id uuid, day date, dose_time text)
language sql stable set search_path = ''
as $$
  select r.id, c.recipient_name, m.id, d.day, t.dose_time
  from public.reminder_devices r
  join public.care_circles c on c.id = r.circle_id
  cross join lateral (select coalesce(c.time_zone, r.time_zone) as tz) z
  cross join lateral (
    select (now() at time zone z.tz)::date - back as day from generate_series(0, 1) back
  ) d
  join public.medications m
    on m.circle_id = c.id and m.active and m.frequency <> 'As needed'
    and (m.frequency <> 'Weekly' or m.weekday = extract(dow from d.day))
  cross join lateral unnest(m.times) t(dose_time)
  cross join lateral (
    select case when t.dose_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      then (d.day + t.dose_time::time) at time zone z.tz end as due_at
  ) x
  where x.due_at <= now() - interval '60 minutes'
    and x.due_at > now() - interval '3 hours'
    and x.due_at > greatest(m.created_at, r.created_at)
    and not exists (
      select 1 from public.medication_logs l
      where l.medication_id = m.id and l.log_date = d.day and l.dose_time = t.dose_time and l.undone_at is null
    )
    and not exists (
      select 1 from private.reminders_sent s
      where s.device_id = r.id and s.medication_id = m.id and s.day = d.day and s.dose_time = t.dose_time
    );
$$;

-- The app's /api/reminders route calls the next three with the one-time code that
-- the scheduled job sent it. Without a code from the last 5 minutes they do nothing.
create or replace function public.claim_reminders(job_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  keys private.push_keys%rowtype;
  found_reminders jsonb;
begin
  perform 1 from private.reminder_jobs
  where token = job_token and not claimed and created_at > now() - interval '5 minutes' for update;
  if not found then
    raise exception 'Unknown job' using errcode = '42501';
  end if;

  select * into keys from private.push_keys;
  if not found then
    return jsonb_build_object('needs_keys', true);
  end if;
  update private.reminder_jobs set claimed = true where token = job_token;

  -- Marked as sent before sending, so a failure can cost a reminder but never repeats one.
  with due as (
    select * from private.due_reminders()
  ), marked as (
    insert into private.reminders_sent select due.device_id, due.medication_id, due.day, due.dose_time from due
    on conflict do nothing returning reminders_sent.device_id, reminders_sent.dose_time
  ), per_device as (
    select marked.device_id, count(*) as doses, min(marked.dose_time) as first_time from marked group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'endpoint', r.endpoint, 'p256dh', r.p256dh, 'auth', r.auth, 'circle_id', r.circle_id,
    'recipient_name', c.recipient_name, 'doses', p.doses, 'first_time', p.first_time
  )), '[]') into found_reminders
  from per_device p
  join public.reminder_devices r on r.id = p.device_id
  join public.care_circles c on c.id = r.circle_id;

  return jsonb_build_object('public_key', keys.public_key, 'private_key', keys.private_key, 'reminders', found_reminders);
end;
$$;

create or replace function public.set_push_keys(job_token text, new_public_key text, new_private_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.reminder_jobs
    where token = job_token and not claimed and created_at > now() - interval '5 minutes'
  ) then
    raise exception 'Unknown job' using errcode = '42501';
  end if;
  insert into private.push_keys (public_key, private_key) values (new_public_key, new_private_key) on conflict do nothing;
end;
$$;

-- Forgets devices whose notification service says they are gone.
create or replace function public.finish_reminders(job_token text, gone uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.reminder_jobs where token = job_token and claimed and created_at > now() - interval '5 minutes';
  if not found then
    raise exception 'Unknown job' using errcode = '42501';
  end if;
  delete from public.reminder_devices where id = any(gone);
end;
$$;

-- Run by the schedule. Calls the app only when there is something to send.
create or replace function private.queue_reminders(app_url text)
returns void
language plpgsql set search_path = ''
as $$
declare
  new_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  delete from private.reminder_jobs where created_at < now() - interval '1 hour';
  delete from private.reminders_sent where day < current_date - 3;
  if exists (select 1 from private.due_reminders()) or not exists (select 1 from private.push_keys) then
    insert into private.reminder_jobs (token) values (new_token);
    perform net.http_post(
      url := app_url || '/api/reminders',
      body := jsonb_build_object('token', new_token),
      timeout_milliseconds := 20000
    );
  end if;
end;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.get_push_key(), public.save_reminder_device(uuid, text, text, text, text) from public, anon;
grant execute on function public.get_push_key(), public.save_reminder_device(uuid, text, text, text, text) to authenticated;
revoke execute on function public.claim_reminders(text), public.set_push_keys(text, text, text), public.finish_reminders(text, uuid[]) from public, authenticated;
grant execute on function public.claim_reminders(text), public.set_push_keys(text, text, text), public.finish_reminders(text, uuid[]) to anon;

commit;
