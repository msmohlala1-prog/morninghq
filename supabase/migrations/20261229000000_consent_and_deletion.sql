-- Recorded consent, and deletion of circles and accounts.
begin;

-- circle_id is set only for recipient_permission.
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  circle_id uuid references public.care_circles(id) on delete cascade,
  kind text not null check (kind in ('terms', 'recipient_permission')),
  version text not null check (length(version) between 1 and 40),
  agreed_at timestamptz not null default now(),
  check ((kind = 'recipient_permission') = (circle_id is not null)),
  unique nulls not distinct (user_id, kind, circle_id, version)
);

alter table public.consents enable row level security;

-- Who agreed and when are filled in by the database, and entries can't be edited.
revoke all on public.consents from public, anon, authenticated;
grant select on public.consents to authenticated;
grant insert (circle_id, kind, version) on public.consents to authenticated;

create policy "Users can read their own consents"
  on public.consents for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can record their own consents"
  on public.consents for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (circle_id is null or circle_id in (select public.get_my_circle_ids()))
  );

-- A circle, its creator and their consent are saved together or not at all.
-- The app calls this only once both boxes are ticked.
create or replace function public.create_care_circle(
  circle_name text,
  recipient_name text,
  recipient_age int,
  conditions text[],
  time_zone text,
  consent_version text
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  insert into public.care_circles (id, name, recipient_name, recipient_age, conditions, time_zone, created_by)
  values (new_id, circle_name, create_care_circle.recipient_name, create_care_circle.recipient_age,
          create_care_circle.conditions, create_care_circle.time_zone, auth.uid());
  insert into public.circle_members (circle_id, user_id, role) values (new_id, auth.uid(), 'admin');
  insert into public.consents (kind, version) values ('terms', consent_version) on conflict do nothing;
  insert into public.consents (kind, version, circle_id) values ('recipient_permission', consent_version, new_id);
  return new_id;
end;
$$;

revoke execute on function public.create_care_circle(text, text, int, text[], text, text) from public, anon;
grant execute on function public.create_care_circle(text, text, int, text[], text, text) to authenticated;

-- Deleting a circle removes everything in it, through the existing cascades.
create policy "Creators can delete their circles"
  on public.care_circles for delete to authenticated
  using (created_by = (select auth.uid()));

-- When someone deletes their account, what they recorded in another family's
-- circle stays with that family, without their name.
alter table public.medications alter column created_by drop not null;
alter table public.medication_logs alter column logged_by drop not null;
alter table public.check_ins alter column created_by drop not null;

alter table public.medications
  drop constraint medications_created_by_fkey,
  add constraint medications_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.medication_logs
  drop constraint medication_logs_logged_by_fkey,
  add constraint medication_logs_logged_by_fkey foreign key (logged_by) references public.profiles(id) on delete set null,
  drop constraint medication_logs_undone_by_fkey,
  add constraint medication_logs_undone_by_fkey foreign key (undone_by) references public.profiles(id) on delete set null;
alter table public.check_ins
  drop constraint check_ins_created_by_fkey,
  add constraint check_ins_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.invites
  drop constraint invites_invited_by_fkey,
  add constraint invites_invited_by_fkey foreign key (invited_by) references public.profiles(id) on delete cascade;

-- Deletes the caller: circles they created, then their sign-in and profile.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;
  delete from public.care_circles where created_by = me;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
