-- Dose tests. Run on an empty throwaway database, never on the live one.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set C '''00000000-0000-0000-0000-00000000000c'''
insert into auth.users(id,email) values (:A,'admin@example.com'),(:C,'stranger@example.com');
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
grant usage on schema t to authenticated;

select t.be(:A);
insert into care_circles(id,name,recipient_name,created_by,time_zone) values ('10000000-0000-0000-0000-000000000001','A','Mum',:A,'America/New_York');
insert into circle_members(circle_id,user_id,role) values ('10000000-0000-0000-0000-000000000001',:A,'admin');
insert into medications(id,circle_id,name,dosage,frequency,times,created_by) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Med','1','Twice daily','{08:00,20:00}',:A);
select t.fails('unknown time zone refused','23514','update care_circles set time_zone=''Mars/Base''');

reset role;
create function t.log(at text, who text) returns text language sql as $$
  select format('insert into medication_logs(id,medication_id,circle_id,status,logged_by,log_date,dose_time) values (%L,%L,%L,%L,%L,%L,%L)',
    '30000000-0000-0000-0000-0000000000'||left(at,2),'20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','taken',who,'2026-12-28',at) $$;
select t.be(:A);
do $$ begin execute t.log('08:00','00000000-0000-0000-0000-00000000000a'); execute t.log('20:00','00000000-0000-0000-0000-00000000000a'); end $$;
select t.eq('both daily doses recorded',(select count(*) from medication_logs)::text,'2');
select t.fails('same dose cannot be recorded twice','23505',replace(t.log('08:00',:A),'000000000008','000000000099'));
select t.fails('cannot sign as someone else','42501',replace(t.log('09:00',:C),'000000000009','000000000098'));

reset role; select t.be(:C);
select t.eq('stranger cannot undo',undo_medication_log('30000000-0000-0000-0000-000000000008')::text,'false');
select t.fails('stranger cannot log','42501',replace(t.log('10:00',:C),'000000000010','000000000097'));

reset role; select t.be(:A);
with u as (update medication_logs set status='missed' returning 1) select t.eq('entries cannot be rewritten',(select count(*) from u)::text,'0');
select t.eq('member can undo',undo_medication_log('30000000-0000-0000-0000-000000000008')::text,'true');
select t.eq('undone entry is kept',(select count(*) from medication_logs)::text,'2');
do $$ begin execute replace(t.log('08:00','00000000-0000-0000-0000-00000000000a'),'000000000008','000000000096'); end $$;
select t.eq('dose can be recorded again after undo',(select count(*) from medication_logs where undone_at is null)::text,'2');
reset role;
