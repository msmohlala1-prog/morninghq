-- Free trial and monthly subscription, one per circle, paid by the person who created it.
-- Off until private.billing_settings has a row with enabled_at set: see docs/billing.md.
begin;

create table if not exists private.billing_settings (
  only_row boolean primary key default true check (only_row),
  -- Billing starts here. Circles older than this get a full trial from this moment.
  enabled_at timestamptz,
  -- For a rehearsal: billing then applies to this circle and nobody else.
  only_circle uuid,
  trial_days int not null default 7 check (trial_days > 0),
  -- The app starts mentioning the end of the trial on this day of it.
  remind_on_day int not null default 5 check (remind_on_day > 0),
  environment text not null default 'sandbox' check (environment in ('sandbox', 'production')),
  client_token text,
  price_id text,
  portal_url text check (portal_url ~ '^https://([a-z0-9-]+\.)*paddle\.com/'),
  webhook_secret text check (length(webhook_secret) >= 16),
  -- Nobody can be asked to pay before paying, cancelling and hearing about both can work.
  check (enabled_at is null or (
    client_token is not null and price_id is not null and portal_url is not null and webhook_secret is not null
  ))
);

-- Circles that never pay.
create table if not exists private.free_circles (
  circle_id uuid primary key references public.care_circles(id) on delete cascade
);

-- Kept apart from medications.created_at, which the app's users can choose.
create table if not exists private.trials (
  circle_id uuid primary key references public.care_circles(id) on delete cascade,
  started_at timestamptz not null default now()
);

create table if not exists private.subscriptions (
  id text primary key,
  circle_id uuid not null references public.care_circles(id) on delete cascade,
  customer_id text,
  status text not null,
  paid_until timestamptz,
  cancels_at timestamptz,
  -- When Paddle says this happened. Its messages can arrive out of order.
  occurred_at timestamptz not null
);
create index if not exists subscriptions_circle on private.subscriptions (circle_id);

alter table private.billing_settings enable row level security;
alter table private.free_circles enable row level security;
alter table private.trials enable row level security;
alter table private.subscriptions enable row level security;

create or replace function private.start_trial()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.trials (circle_id) values (new.circle_id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists start_trial on public.medications;
create trigger start_trial after insert on public.medications
  for each row execute function private.start_trial();

insert into private.trials (circle_id, started_at)
select circle_id, least(min(created_at), now()) from public.medications group by circle_id
on conflict do nothing;

-- off | free | not_started | trial | ended | paid | past_due
-- past_due still counts as paid: Paddle retries the card, then cancels.
create or replace function private.circle_plan(circle uuid)
returns table (state text, trial_ends_at timestamptz, remind_from timestamptz, paid_until timestamptz, cancels_at timestamptz)
language sql stable set search_path = ''
as $$
  select
    case
      when s.enabled_at is null or s.enabled_at > now() or s.only_circle <> circle then 'off'
      when exists (select 1 from private.free_circles f where f.circle_id = circle) then 'free'
      when sub.status = 'past_due' then 'past_due'
      when sub.status is not null then 'paid'
      when t.starts is null then 'not_started'
      when now() < t.starts + make_interval(days => s.trial_days) then 'trial'
      else 'ended'
    end,
    t.starts + make_interval(days => s.trial_days),
    t.starts + make_interval(days => s.remind_on_day - 1),
    sub.paid_until,
    sub.cancels_at
  from (select 1) one
  left join private.billing_settings s on true
  left join lateral (
    select greatest(started_at, s.enabled_at) as starts from private.trials where circle_id = circle
  ) t on true
  left join lateral (
    select * from private.subscriptions
    where circle_id = circle and status in ('active', 'trialing', 'past_due')
    order by status = 'past_due', paid_until desc nulls last limit 1
  ) sub on true;
$$;

create or replace function public.circle_can_add(circle uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select state <> 'ended' from private.circle_plan(circle); $$;

-- Only new entries stop. Reading, downloading, undoing a mistake, correcting or stopping
-- a medicine and updating the emergency card keep working, because wrong details are unsafe.
create policy "New medications need a trial or subscription"
  on public.medications as restrictive for insert to authenticated
  with check (public.circle_can_add(circle_id));
create policy "New doses need a trial or subscription"
  on public.medication_logs as restrictive for insert to authenticated
  with check (public.circle_can_add(circle_id));
create policy "New check-ins need a trial or subscription"
  on public.check_ins as restrictive for insert to authenticated
  with check (public.circle_can_add(circle_id));

-- What the app shows a member about their circle. Only its creator gets what checkout needs.
create or replace function public.get_billing(circle uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  plan record;
  settings private.billing_settings%rowtype;
  payer boolean;
begin
  if not exists (select 1 from public.circle_members where circle_id = circle and user_id = auth.uid()) then
    raise exception 'Not a member of this circle' using errcode = '42501';
  end if;
  select * into plan from private.circle_plan(circle);
  select * into settings from private.billing_settings;
  select created_by = auth.uid() into payer from public.care_circles where id = circle;

  return jsonb_build_object(
    'state', plan.state,
    'is_payer', payer,
    'trial_ends_at', plan.trial_ends_at,
    'remind', plan.state = 'trial' and now() >= plan.remind_from,
    'paid_until', plan.paid_until,
    'cancels_at', plan.cancels_at,
    'portal_url', case when payer and plan.state in ('paid', 'past_due') then settings.portal_url end,
    'checkout', case when payer and plan.state in ('not_started', 'trial', 'ended') then jsonb_build_object(
      'environment', settings.environment, 'token', settings.client_token, 'price_id', settings.price_id
    ) end
  );
end;
$$;

-- Paddle's messages, passed on by /api/paddle exactly as received. The signature is
-- checked here, so nothing outside the database needs the secret.
create or replace function public.paddle_webhook(raw_body text, signature text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  secret text := (select webhook_secret from private.billing_settings);
  sent_at text := substring(signature from '(?:^|;)ts=([0-9]{1,12})(?:;|$)');
  expected text;
  event jsonb;
  sub jsonb;
  circle uuid;
begin
  expected := encode(extensions.hmac(convert_to(sent_at || ':' || raw_body, 'UTF8'), convert_to(secret, 'UTF8'), 'sha256'), 'hex');
  -- There can be two h1 values while the secret is being replaced.
  if expected is null
    or abs(extract(epoch from now()) - sent_at::bigint) > 300
    or not exists (select 1 from regexp_split_to_table(signature, ';') part where part = 'h1=' || expected)
  then
    raise exception 'Bad signature' using errcode = '42501';
  end if;

  event := raw_body::jsonb;
  if event->>'event_type' not like 'subscription.%' then
    return 'ignored';
  end if;
  sub := event->'data';

  select s.circle_id into circle from private.subscriptions s where s.id = sub->>'id';
  if circle is null then
    select c.id into circle from public.care_circles c where c.id::text = sub->'custom_data'->>'circle_id';
  end if;
  if circle is null then
    return 'unknown_circle';
  end if;

  insert into private.subscriptions as s (id, circle_id, customer_id, status, paid_until, cancels_at, occurred_at)
  values (
    sub->>'id', circle, sub->>'customer_id', sub->>'status',
    (sub->'current_billing_period'->>'ends_at')::timestamptz,
    case when sub->'scheduled_change'->>'action' = 'cancel' then (sub->'scheduled_change'->>'effective_at')::timestamptz end,
    (event->>'occurred_at')::timestamptz
  )
  on conflict (id) do update set
    customer_id = excluded.customer_id, status = excluded.status, paid_until = excluded.paid_until,
    cancels_at = excluded.cancels_at, occurred_at = excluded.occurred_at
  where s.occurred_at <= excluded.occurred_at;
  return 'saved';
end;
$$;

-- Deleting a circle can't stop Paddle charging for it, so cancelling has to come first.
create or replace function private.refuse_delete_while_paying()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from private.subscriptions
    where circle_id = old.id and status <> 'canceled' and cancels_at is null
  ) then
    raise exception 'Cancel the subscription first' using errcode = 'MH001';
  end if;
  return old;
end;
$$;

drop trigger if exists refuse_delete_while_paying on public.care_circles;
create trigger refuse_delete_while_paying before delete on public.care_circles
  for each row execute function private.refuse_delete_while_paying();

-- Unchanged, except that circles where nobody can record a dose get no reminders.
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
  where public.circle_can_add(c.id)
    and x.due_at <= now() - interval '60 minutes'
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

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.circle_can_add(uuid), public.get_billing(uuid) from public, anon;
grant execute on function public.circle_can_add(uuid), public.get_billing(uuid) to authenticated;
revoke execute on function public.paddle_webhook(text, text) from public, authenticated;
grant execute on function public.paddle_webhook(text, text) to anon;

commit;
