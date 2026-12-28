-- Private invites, working joins, and member removal.
begin;

create or replace function public.get_my_admin_circle_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select circle_id from public.circle_members
  where user_id = (select auth.uid()) and role = 'admin';
$$;

-- Invites: only a circle's admins can see, create or cancel them.
-- Joining goes through accept_invite(), so nobody needs to read or edit this table.
drop policy if exists "Anyone can read invites by token" on public.invites;
drop policy if exists "Invite can be updated to accepted" on public.invites;
drop policy if exists "Circle admins can create invites" on public.invites;

create policy "Circle admins can read invites"
  on public.invites for select to authenticated
  using (circle_id in (select public.get_my_admin_circle_ids()));

create policy "Circle admins can create invites"
  on public.invites for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and circle_id in (select public.get_my_admin_circle_ids())
  );

create policy "Circle admins can cancel invites"
  on public.invites for delete to authenticated
  using (circle_id in (select public.get_my_admin_circle_ids()));

-- Returns: joined | already_member | expired | invalid
create or replace function public.accept_invite(invite_token text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  inv public.invites%rowtype;
begin
  if me is null then
    raise exception 'Sign in to accept an invite' using errcode = '42501';
  end if;

  -- Lock the row so one link cannot be used twice at the same moment.
  select * into inv from public.invites where token = invite_token for update;
  if not found then
    return 'invalid';
  end if;
  if exists (select 1 from public.circle_members where circle_id = inv.circle_id and user_id = me) then
    return 'already_member';
  end if;
  if inv.accepted then
    return 'invalid';
  end if;
  if inv.expires_at <= now() then
    return 'expired';
  end if;

  insert into public.circle_members (circle_id, user_id, role) values (inv.circle_id, me, 'member');
  update public.invites set accepted = true where id = inv.id;
  return 'joined';
end;
$$;

revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- Members: the only direct insert is a creator adding themselves to their new circle.
drop policy if exists "Users can add members" on public.circle_members;
drop policy if exists "Admins can add members" on public.circle_members;
create policy "Creators can join their own circle"
  on public.circle_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and circle_id in (select id from public.care_circles where created_by = (select auth.uid()))
  );

-- Admins can remove anyone except the creator. Members can leave.
create policy "Admins can remove members and members can leave"
  on public.circle_members for delete to authenticated
  using (
    (circle_id in (select public.get_my_admin_circle_ids()) or user_id = (select auth.uid()))
    and not exists (
      select 1 from public.care_circles c
      where c.id = circle_members.circle_id and c.created_by = circle_members.user_id
    )
  );

-- Circle details: admins only, as the policy name always said.
drop policy if exists "Circle admins can update their circles" on public.care_circles;
create policy "Circle admins can update their circles"
  on public.care_circles for update to authenticated
  using (id in (select public.get_my_admin_circle_ids()))
  with check (id in (select public.get_my_admin_circle_ids()));

commit;
