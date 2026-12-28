-- Consent and deletion tests. Run on an empty throwaway database, never on the live one.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
insert into auth.users(id,email) values (:A,'admin@example.com'),(:B,'sibling@example.com'),(:C,'stranger@example.com');
create schema t;
create function t.be(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claims', json_build_object('sub',uid)::text, false);
  execute 'set role authenticated';
end $$;
create function t.eq(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise notice 'ok %', label;
end $$;
create function t.fails(label text, code text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if sqlstate = code then raise notice 'ok %', label; return; end if;
    raise exception 'FAIL %: % %', label, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL %: was allowed', label;
end $$;
grant usage on schema t to authenticated, anon;

-- A creates a circle, B joins it and also has their own.
select t.be(:A);
select create_care_circle('Mum''s','Mum',74,'{}','America/New_York','v1') as ca \gset
select t.eq('creator is admin',(select role from circle_members where circle_id=:'ca'),'admin');
select t.eq('both consents recorded',(select string_agg(kind,',' order by kind) from consents),'recipient_permission,terms');
select t.fails('no circle without a consent version','23502','select create_care_circle(''x'',''x'',1,''{}'',null,null)');
select t.eq('failed attempt leaves no circle',(select count(*) from care_circles)::text,'1');
select t.fails('cannot choose who agreed','42501','insert into consents(user_id,kind,version) values (''00000000-0000-0000-0000-00000000000b'',''terms'',''v1'')');
select t.fails('cannot backdate','42501','insert into consents(kind,version,agreed_at) values (''terms'',''v2'',''2020-01-01'')');
select t.fails('cannot edit','42501','update consents set version=''v9''');
insert into invites(circle_id,invited_by) values (:'ca',:A) returning token \gset
reset role; select t.be(:B);
select t.eq('sibling joins',accept_invite(:'token'),'joined');
select t.eq('consents are private',(select count(*) from consents)::text,'0');
select create_care_circle('Dad''s','Dad',80,'{}',null,'v1') as cb \gset
insert into medications(id,circle_id,name,dosage,frequency,times,created_by) values ('20000000-0000-0000-0000-000000000001',:'ca','Med','1','Once daily','{08:00}',:B);
insert into medication_logs(medication_id,circle_id,status,logged_by,log_date,dose_time) values ('20000000-0000-0000-0000-000000000001',:'ca','taken',:B,'2026-12-28','08:00');
select undo_medication_log((select id from medication_logs));
insert into check_ins(circle_id,mood,energy,pain,created_by) values (:'ca','good','high','none',:B);
with d as (delete from care_circles where id=:'ca' returning 1) select t.eq('member cannot delete the circle',(select count(*) from d)::text,'0');

reset role; select t.be(:C);
select t.fails('stranger cannot vouch for a circle','42501',format('insert into consents(kind,version,circle_id) values (''recipient_permission'',''v1'',%L)',:'ca'));
with d as (delete from care_circles returning 1) select t.eq('stranger cannot delete circles',(select count(*) from d)::text,'0');

reset role; set role anon;
select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claims','',false);
select t.fails('signed-out visitor cannot delete an account','42501','select delete_my_account()');

-- B deletes their account.
reset role; select t.be(:B);
select delete_my_account();
reset role;
select t.eq('sign-in and profile gone',(select (select count(*) from auth.users where id=:B)+(select count(*) from profiles where id=:B))::text,'0');
select t.eq('own circle gone',(select count(*) from care_circles where id=:'cb')::text,'0');
select t.eq('own consents gone',(select count(*) from consents where user_id=:B)::text,'0');
select t.eq('family keeps the medicine',(select count(*) from medications where created_by is null)::text,'1');
select t.eq('family keeps the dose history',(select count(*) from medication_logs where logged_by is null and undone_by is null and undone_at is not null)::text,'1');
select t.eq('family keeps the check-in',(select count(*) from check_ins where created_by is null)::text,'1');
select t.eq('others untouched',(select count(*) from auth.users)::text,'2');

-- A deletes the circle, then the account.
select t.be(:A);
insert into emergency_info(circle_id,blood_type) values (:'ca','O+');
delete from care_circles where id=:'ca';
reset role;
select t.eq('nothing of the circle is left',(select (select count(*) from medications)+(select count(*) from medication_logs)+(select count(*) from check_ins)+(select count(*) from emergency_info)+(select count(*) from invites)+(select count(*) from circle_members)+(select count(*) from consents where circle_id is not null))::text,'0');
select t.eq('account stays',(select count(*) from profiles where id=:A)::text,'1');
