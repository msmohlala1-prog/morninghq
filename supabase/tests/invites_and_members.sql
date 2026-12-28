-- Access tests. Run on an empty throwaway database, never on the live one.
-- Every check raises an error if it fails.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
insert into auth.users(id,email) values (:A,'admin@example.com'),(:B,'sibling@example.com'),(:C,'stranger@example.com');
create schema t;
create function t.be(r text, uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claims', json_build_object('sub',uid)::text, false);
  execute format('set role %I', r);
end $$;
create function t.eq(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise notice 'ok %', label;
end $$;
create function t.denied(label text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when insufficient_privilege then raise notice 'ok %', label; return; end;
  raise exception 'FAIL %: was allowed', label;
end $$;
grant usage on schema t to anon, authenticated;

select t.be('authenticated', :A);
insert into care_circles(id,name,recipient_name,created_by) values ('10000000-0000-0000-0000-000000000001','A','Mum',:A) returning id;
insert into circle_members(circle_id,user_id,role) values ('10000000-0000-0000-0000-000000000001',:A,'admin');
insert into medications(circle_id,name,dosage,frequency,created_by) values ('10000000-0000-0000-0000-000000000001','Med','1','Once daily',:A);
insert into invites(circle_id,invited_by,token) values
 ('10000000-0000-0000-0000-000000000001',:A,'good'),('10000000-0000-0000-0000-000000000001',:A,'spare');
insert into invites(circle_id,invited_by,token,expires_at) values ('10000000-0000-0000-0000-000000000001',:A,'old',now()-interval '1 day');
select t.eq('admin sees own invites',(select count(*) from invites)::text,'3');

reset role; select t.be('anon','');
select t.eq('signed-out visitor sees no invites',(select count(*) from invites)::text,'0');
select t.denied('signed-out visitor cannot accept','select public.accept_invite(''good'')');

reset role; select t.be('authenticated', :C);
select t.eq('stranger sees no invites',(select count(*) from invites)::text,'0');
with u as (update invites set accepted=false returning 1) select t.eq('stranger cannot edit invites',(select count(*) from u)::text,'0');
select t.eq('stranger sees no medications',(select count(*) from medications)::text,'0');
select t.denied('stranger cannot add themselves',format('insert into circle_members(circle_id,user_id,role) values (%L,%L,%L)','10000000-0000-0000-0000-000000000001',:C,'admin'));
select t.eq('expired link',accept_invite('old'),'expired');
select t.eq('unknown link',accept_invite('nope'),'invalid');

reset role; select t.be('authenticated', :B);
select t.eq('sibling joins',accept_invite('good'),'joined');
select t.eq('sibling accepts again',accept_invite('good'),'already_member');
select t.eq('sibling reads medications',(select count(*) from medications)::text,'1');
select t.eq('sibling joined as member',(select role from circle_members where user_id=:B),'member');
select t.eq('member cannot see invites',(select count(*) from invites)::text,'0');
select t.denied('member cannot add others',format('insert into circle_members(circle_id,user_id) values (%L,%L)','10000000-0000-0000-0000-000000000001',:C));
with u as (update circle_members set role='admin' returning 1) select t.eq('member cannot promote themselves',(select count(*) from u)::text,'0');
with u as (update care_circles set name='x' returning 1) select t.eq('member cannot rename circle',(select count(*) from u)::text,'0');
with d as (delete from circle_members where user_id=:A returning 1) select t.eq('member cannot remove admin',(select count(*) from d)::text,'0');

reset role; select t.be('authenticated', :C);
select t.eq('used link does not work again',accept_invite('good'),'invalid');

reset role; select t.be('authenticated', :A);
with d as (delete from circle_members where user_id=:A returning 1) select t.eq('creator cannot be removed',(select count(*) from d)::text,'0');
with d as (delete from circle_members where user_id=:B returning 1) select t.eq('admin removes sibling',(select count(*) from d)::text,'1');

reset role; select t.be('authenticated', :B);
select t.eq('removed member loses medications',(select count(*) from medications)::text,'0');
select t.eq('removed member loses circle',(select count(*) from care_circles)::text,'0');
select t.eq('removed member cannot rejoin with old link',accept_invite('good'),'invalid');
select t.eq('fresh link lets them back',accept_invite('spare'),'joined');
with d as (delete from circle_members where user_id=:B returning 1) select t.eq('member can leave',(select count(*) from d)::text,'1');
reset role;
