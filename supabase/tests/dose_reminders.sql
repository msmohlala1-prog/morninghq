-- Reminder tests. Run on an empty throwaway database, never on the live one.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
\set K '''10000000-0000-0000-0000-000000000001'''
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
-- Stands in for pg_net, so nothing is sent.
create schema net;
create table net.calls(url text, body jsonb);
create function net.http_post(url text, body jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.calls values (url, body) returning 1 $$;

insert into care_circles(id,name,recipient_name,created_by,time_zone) values (:K,'M','Mum',:A,'America/New_York');
insert into circle_members(circle_id,user_id,role) values (:K,:A,'admin'),(:K,:B,'member');
-- Times are set around now, on New York's clock, so the test works at any hour.
create function t.at(ago interval) returns text language sql as $$ select to_char((now() - ago) at time zone 'America/New_York','HH24:MI') $$;
create function t.day(ago interval) returns date language sql as $$ select ((now() - ago) at time zone 'America/New_York')::date $$;
insert into medications(id,circle_id,name,dosage,frequency,times,weekday,active,created_by,created_at)
select ('20000000-0000-0000-0000-00000000000'||n)::uuid,:K,'Med'||n,'1',f,array[tm],w,act,:A,now()-interval '3 days' from (values
  (1,'Once daily',t.at('90 min'),null::int,true),
  (2,'Once daily',t.at('30 min'),null,true),
  (3,'Once daily',t.at('5 hours'),null,true),
  (4,'As needed',t.at('90 min'),null,true),
  (5,'Once daily',t.at('90 min'),null,false),
  (6,'Weekly',t.at('90 min'),(extract(dow from t.day('90 min'))::int+1)%7,true),
  (7,'Once daily','bad',null,true),
  (8,'Once daily',t.at('100 min'),null,true)) v(n,f,tm,w,act);

select t.be(:A);
select t.eq('off for everyone at first',(select count(*) from reminder_devices)::text,'0');
select save_reminder_device(:K,'https://fcm.googleapis.com/fcm/send/a','p','a','America/Los_Angeles');
select t.fails('only real notification services','23514',format('select save_reminder_device(%L,''https://evil.example/fcm.googleapis.com/'',''p'',''a'',''UTC'')',:K));
select t.fails('lookalike host refused','23514',format('select save_reminder_device(%L,''https://evilgoogleapis.com/x'',''p'',''a'',''UTC'')',:K));
select t.fails('no direct writes','42501','update reminder_devices set endpoint=''x''');
select t.fails('keys are not readable','42501','select * from private.push_keys');
select t.fails('members cannot claim jobs','42501','select claim_reminders(''x'')');
reset role; select t.be(:B);
select t.eq('devices are private',(select count(*) from reminder_devices)::text,'0');
reset role; select t.be(:C);
select t.fails('stranger cannot get a circle''s reminders','23503',format('select save_reminder_device(%L,''https://fcm.googleapis.com/c'',''p'',''a'',''UTC'')',:K));
reset role;
update reminder_devices set created_at = now() - interval '2 days';

select t.eq('only the late daily doses are due',(select string_agg(right(medication_id::text,1),',' order by medication_id) from private.due_reminders()),'1,8');
insert into medication_logs(medication_id,circle_id,status,logged_by,log_date,dose_time) values ('20000000-0000-0000-0000-000000000008',:K,'taken',:B,t.day('100 min'),t.at('100 min'));
select t.eq('a recorded dose is not due',(select string_agg(right(medication_id::text,1),',') from private.due_reminders()),'1');

select private.queue_reminders('https://app.test');
select body->>'token' as tok from net.calls \gset
set role anon;
select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claims','',false);
select t.fails('a made-up code gets nothing','42501','select claim_reminders(''nope'')');
select t.fails('a made-up code sets no keys','42501','select set_push_keys(''nope'',''x'',''y'')');
select t.eq('first run asks for keys',claim_reminders(:'tok')->>'needs_keys','true');
select set_push_keys(:'tok','pub','priv');
select set_push_keys(:'tok','pub2','priv2');
select claim_reminders(:'tok') as job \gset
select t.eq('keys are set once',(:'job'::jsonb)->>'public_key','pub');
select t.eq('one device is told about one dose',(select jsonb_array_length((:'job'::jsonb)->'reminders')||' '||((:'job'::jsonb)->'reminders'->0->>'doses')),'1 1');
select t.fails('a code works once','42501',format('select claim_reminders(%L)',:'tok'));
select finish_reminders(:'tok',array[((:'job'::jsonb)->'reminders'->0->>'id')::uuid]);
reset role;
select t.eq('a dead device is forgotten',(select count(*) from reminder_devices)::text,'0');

insert into reminder_devices(user_id,circle_id,endpoint,p256dh,auth,time_zone,created_at) values (:B,:K,'https://web.push.apple.com/b','p','a','UTC',now()-interval '2 days');
truncate net.calls;
select private.queue_reminders('https://app.test');
select body->>'token' as tok from net.calls \gset
set role anon; select claim_reminders(:'tok'); reset role;
truncate net.calls;
select private.queue_reminders('https://app.test');
select t.eq('never told twice, and no call when nothing is due',(select count(*) from net.calls)::text,'0');
update private.reminder_jobs set claimed=false, created_at=now()-interval '6 minutes';
set role anon; select t.fails('old codes stop working','42501',format('select claim_reminders(%L)',:'tok')); reset role;
delete from circle_members where user_id=:B;
select t.eq('leaving the circle ends reminders',(select count(*) from reminder_devices)::text,'0');
