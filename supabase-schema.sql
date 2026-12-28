-- MorningHQ Database Schema
-- The starting database, matching the live project on 2026-12-28.
-- For a new project, run this first, then every file in supabase/migrations in order.

-- 1. Profiles (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  email text not null,
  avatar_color text not null default '#7C3AED',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can update their own profile"
  on public.profiles for update using (id = auth.uid());

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
declare
  colors text[] := array['#7C3AED','#3B82F6','#EC4899','#22C55E','#8B5CF6','#EF4444','#06B6D4','#F97316'];
begin
  insert into public.profiles (id, full_name, email, avatar_color)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    colors[1 + floor(random() * 8)::int]
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Care Circles
create table public.care_circles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  recipient_name text not null,
  recipient_age int,
  conditions text[] default '{}',
  created_by uuid references public.profiles(id) not null,
  created_at timestamptz not null default now()
);

alter table public.care_circles enable row level security;

create policy "Authenticated users can create circles"
  on public.care_circles for insert
  with check (auth.uid() = created_by);

-- 3. Circle Members
create table public.circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.care_circles(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  unique(circle_id, user_id)
);

alter table public.circle_members enable row level security;

-- 4. Medications
create table public.medications (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.care_circles(id) on delete cascade not null,
  name text not null,
  dosage text not null,
  frequency text not null,
  times text[] not null default '{}',
  notes text,
  active boolean not null default true,
  created_by uuid references public.profiles(id) not null,
  created_at timestamptz not null default now()
);

alter table public.medications enable row level security;

create policy "Circle members can read medications"
  on public.medications for select
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can add medications"
  on public.medications for insert
  with check (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can update medications"
  on public.medications for update
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

-- 5. Medication Logs
create table public.medication_logs (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid references public.medications(id) on delete cascade not null,
  circle_id uuid references public.care_circles(id) on delete cascade not null,
  status text not null check (status in ('taken', 'missed', 'skipped')),
  logged_by uuid references public.profiles(id) not null,
  logged_at timestamptz not null default now(),
  log_date date not null default current_date,
  notes text
);

alter table public.medication_logs enable row level security;

create policy "Circle members can read medication logs"
  on public.medication_logs for select
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can log medications"
  on public.medication_logs for insert
  with check (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

-- 6. Check-ins
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.care_circles(id) on delete cascade not null,
  mood text not null check (mood in ('good', 'okay', 'low')),
  energy text not null check (energy in ('high', 'medium', 'low')),
  pain text not null check (pain in ('none', 'mild', 'moderate', 'severe')),
  notes text,
  created_by uuid references public.profiles(id) not null,
  created_at timestamptz not null default now()
);

alter table public.check_ins enable row level security;

create policy "Circle members can read check-ins"
  on public.check_ins for select
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can create check-ins"
  on public.check_ins for insert
  with check (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

-- 7. Emergency Info
create table public.emergency_info (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.care_circles(id) on delete cascade not null unique,
  blood_type text,
  allergies text[] default '{}',
  doctor_name text,
  doctor_phone text,
  insurance_info text,
  emergency_contacts jsonb default '[]',
  additional_notes text,
  updated_at timestamptz not null default now()
);

alter table public.emergency_info enable row level security;

create policy "Circle members can read emergency info"
  on public.emergency_info for select
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can create emergency info"
  on public.emergency_info for insert
  with check (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

create policy "Circle members can update emergency info"
  on public.emergency_info for update
  using (circle_id in (select circle_id from public.circle_members where user_id = auth.uid()));

-- 8. Invites
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.care_circles(id) on delete cascade not null,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  invited_by uuid references public.profiles(id) not null,
  email text,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

alter table public.invites enable row level security;

create policy "Anyone can read invites by token"
  on public.invites for select
  using (true);

create policy "Circle admins can create invites"
  on public.invites for insert
  with check (circle_id in (select circle_id from public.circle_members where user_id = auth.uid() and role = 'admin'));

create policy "Invite can be updated to accepted"
  on public.invites for update
  using (true);

-- 9. Policies that need circle_members to exist first
-- Reads memberships without triggering circle_members' own policies (avoids recursion)
create or replace function public.get_my_circle_ids()
returns setof uuid
language sql stable security definer set search_path to 'public'
as $$
  select circle_id from circle_members where user_id = auth.uid();
$$;

create policy "Users can read profiles of their circle members"
  on public.profiles for select
  using (
    id = auth.uid()
    or id in (select user_id from public.circle_members where circle_id in (select public.get_my_circle_ids()))
  );

create policy "Users can insert their own profile"
  on public.profiles for insert with check (id = auth.uid());

create policy "Circle members can read their circles"
  on public.care_circles for select
  using (id in (select public.get_my_circle_ids()) or created_by = auth.uid());

create policy "Circle admins can update their circles"
  on public.care_circles for update
  using (id in (select public.get_my_circle_ids()));

create policy "Circle members can see other members"
  on public.circle_members for select
  using (circle_id in (select public.get_my_circle_ids()));

create policy "Users can add members"
  on public.circle_members for insert
  with check (
    circle_id in (select id from public.care_circles where created_by = auth.uid())
    or circle_id in (select public.get_my_circle_ids())
  );
