-- Trial and subscription tests. Run on an empty throwaway database, never on the live one.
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
\set L '''10000000-0000-0000-0000-000000000002'''
insert into care_circles(id,name,recipient_name,created_by) values (:K,'M','Mum',:A),(:L,'D','Dad',:C);
insert into circle_members(circle_id,user_id,role) values (:K,:A,'admin'),(:K,:B,'member'),(:L,:C,'admin');
create function t.med(circle uuid, uid uuid) returns text language sql as $$
  insert into public.medications(circle_id,name,dosage,frequency,times,created_by,created_at) values (circle,'Med','1','As needed','{}',uid,'2030-01-01') returning 'added' $$;
create function t.state(circle uuid) returns text language sql as $$ select get_billing(circle)->>'state' $$;
-- A message from Paddle, signed the way Paddle signs it.
create function t.sign(body text, secret text default 'test-webhook-secret', at timestamptz default now()) returns text language sql as $$
  select 'ts='||extract(epoch from at)::bigint||';h1='||encode(extensions.hmac(extract(epoch from at)::bigint||':'||body, secret, 'sha256'),'hex') $$;
create function t.event(sub text, circle text, status text, at timestamptz, change jsonb default null) returns text language sql as $$
  select jsonb_build_object('event_type','subscription.updated','occurred_at',at,'data',jsonb_build_object(
    'id',sub,'status',status,'customer_id','ctm_1','custom_data',jsonb_build_object('circle_id',circle),
    'current_billing_period',jsonb_build_object('ends_at','2027-02-01T00:00:00Z'),'scheduled_change',change))::text $$;
create function t.paddle(sub text, circle text, status text, at timestamptz, change jsonb default null) returns text language sql security definer as $$
  select public.paddle_webhook(e, t.sign(e)) from t.event(sub,circle,status,at,change) e $$;

-- Switched off: nobody notices anything.
select t.be(:A);
select t.eq('off by default',t.state(:K),'off');
select t.eq('no checkout while off',get_billing(:K)->>'checkout',null);
select t.eq('adding works while off',t.med(:K,:A),'added');
select t.fails('settings are private','42501','select * from private.billing_settings');
select t.fails('subscriptions are private','42501','select * from private.subscriptions');
select t.fails('strangers see no billing','42501',format('select get_billing(%L)',:L));
select t.fails('members cannot pose as Paddle','42501','select paddle_webhook(''{}'',''x'')');
reset role;
update private.trials set started_at = now() - interval '30 days';
select t.be(:A); select t.eq('still off a month later',t.med(:K,:A),'added'); reset role;
select t.fails('cannot turn on half set up','23514','insert into private.billing_settings(enabled_at) values (now())');

insert into private.billing_settings(enabled_at,only_circle,client_token,price_id,portal_url,webhook_secret)
values (now(),:L,'test_x','pri_x','https://sandbox-customer-portal.paddle.com/cpl_x','test-webhook-secret');
select t.be(:A); select t.eq('a rehearsal leaves others alone',t.state(:K),'off'); reset role;
select t.be(:C); select t.eq('waits for the first medicine',t.state(:L),'not_started');
select t.med(:L,:C);
select t.eq('first medicine starts the trial',t.state(:L),'trial');
select t.eq('trial is 7 days',(((get_billing(:L)->>'trial_ends_at')::timestamptz - now()) between interval '6 days 23 hours' and interval '7 days')::text,'true');
reset role;

update private.billing_settings set only_circle = null;
select t.be(:A);
select t.eq('older circles get a full trial from the start of billing',t.state(:K)||' '||(((get_billing(:K)->>'trial_ends_at')::timestamptz - now()) > interval '6 days 23 hours')::text,'trial true');
select t.eq('no mention on day 1',get_billing(:K)->>'remind','false');
select t.eq('payer gets checkout',get_billing(:K)->'checkout'->>'price_id','pri_x');
reset role;
update private.billing_settings set enabled_at = now() - interval '4 days' + interval '1 minute';
select t.be(:A); select t.eq('no mention at the end of day 4',get_billing(:K)->>'remind','false'); reset role;
update private.billing_settings set enabled_at = now() - interval '4 days';
select t.be(:A); select t.eq('mentioned on day 5',get_billing(:K)->>'remind','true'); reset role;
update private.billing_settings set enabled_at = now() - interval '7 days' + interval '1 minute';
select t.be(:B); select t.eq('last minute still works',t.med(:K,:B),'added'); reset role;

-- A reminder is due just before the trial ends.
insert into medications(id,circle_id,name,dosage,frequency,times,created_by,created_at)
select '20000000-0000-0000-0000-000000000001',:K,'Daily','1','Once daily',array[to_char((now() - interval '90 min') at time zone 'UTC','HH24:MI')],:A,now()-interval '3 days';
insert into reminder_devices(user_id,circle_id,endpoint,p256dh,auth,time_zone,created_at) values (:B,:K,'https://web.push.apple.com/b','p','a','UTC',now()-interval '2 days');
select t.eq('reminders work in the trial',(select count(*) from private.due_reminders())::text,'1');

-- Ended, unpaid.
update private.trials set started_at = now() - interval '30 days';
update private.billing_settings set enabled_at = now() - interval '7 days';
select t.eq('no reminders for doses nobody can record',(select count(*) from private.due_reminders())::text,'0');
select t.be(:B);
select t.eq('ended',t.state(:K),'ended');
select t.eq('member gets no checkout',get_billing(:K)->>'checkout',null);
select t.fails('no new medicine','42501',format('select t.med(%L,%L)',:K,:B));
select t.fails('no new dose','42501',format('insert into medication_logs(medication_id,circle_id,status,logged_by) values (''20000000-0000-0000-0000-000000000001'',%L,''taken'',%L)',:K,:B));
select t.fails('no new check-in','42501',format('insert into check_ins(circle_id,mood,energy,pain,created_by) values (%L,''good'',''high'',''none'',%L)',:K,:B));
select t.eq('everything is readable',(select count(*) from medications)::text,'4');
with u as (update medications set active=false where name='Daily' returning 1) select t.eq('a medicine can be stopped',(select count(*) from u)::text,'1');
insert into emergency_info(circle_id,allergies) values (:K,'{Penicillin}') on conflict (circle_id) do update set allergies=excluded.allergies;
select t.eq('the emergency card can be updated',(select allergies[1] from emergency_info),'Penicillin');
reset role;

-- Paddle's messages.
set role anon;
select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claims','',false);
select t.fails('unsigned','42501','select paddle_webhook(''{}'',null)');
select t.fails('empty signature','42501','select paddle_webhook(''{}'','''')');
reset role;
select t.event('sub_1',:K,'active',now()) as body \gset
select t.sign(:'body') as good, t.sign(:'body','another-secret-here') as wrong, t.sign(:'body','test-webhook-secret',now()-interval '10 min') as old \gset
set role anon;
select t.fails('wrong secret','42501',format('select paddle_webhook(%L,%L)',:'body',:'wrong'));
select t.fails('too old','42501',format('select paddle_webhook(%L,%L)',:'body',:'old'));
select t.fails('changed body','42501',format('select paddle_webhook(%L,%L)',:'body'||' ',:'good'));
select t.eq('genuine',paddle_webhook(:'body',:'good'),'saved');
select t.eq('repeated',paddle_webhook(:'body',:'good'),'saved');
select t.eq('two signatures during a secret change',paddle_webhook(:'body',replace(:'good',';h1=',';h1=00;h1=')),'saved');
reset role;
select t.eq('kept once',(select count(*) from private.subscriptions)::text,'1');
select t.be(:B);
select t.eq('paid',t.state(:K),'paid');
select t.eq('everyone can add again',t.med(:K,:B),'added');
select t.eq('member gets no portal link',get_billing(:K)->>'portal_url',null);
reset role;
select t.be(:C); select t.eq('other circles are not paid for',t.state(:L),'ended'); reset role;

select t.eq('unknown circle',t.paddle('sub_9','nonsense','active',now()),'unknown_circle');
select t.paddle('sub_1',:K,'canceled',now()-interval '1 hour');
select t.be(:A); select t.eq('a late, older message changes nothing',t.state(:K),'paid');
select t.fails('no deleting while it would renew','MH001',format('delete from care_circles where id=%L',:K));
select t.fails('nor deleting the account','MH001','select delete_my_account()');
reset role;
select t.paddle('sub_1',:K,'past_due',now()+interval '1 second');
select t.be(:A); select t.eq('failed card keeps access',t.state(:K)||' '||t.med(:K,:A),'past_due added'); reset role;
select t.paddle('sub_1',:K,'active',now()+interval '2 seconds','{"action":"cancel","effective_at":"2027-02-01T00:00:00Z"}');
select t.be(:A); select t.eq('cancelled, but paid until the end of the month',t.state(:K)||' '||(get_billing(:K)->>'cancels_at' is not null)::text,'paid true'); reset role;
select t.paddle('sub_1',:K,'canceled',now()+interval '3 seconds');
select t.be(:A); select t.eq('over',t.state(:K),'ended'); reset role;
select t.paddle('sub_2',:K,'active',now());
select t.be(:A); select t.eq('subscribing again works',t.state(:K),'paid'); reset role;
select t.paddle('sub_2',:K,'active',now()+interval '1 second','{"action":"cancel","effective_at":"2027-02-01T00:00:00Z"}');
insert into private.free_circles values (:L);
select t.be(:C); select t.eq('free circles never pay',t.state(:L)||' '||t.med(:L,:C),'free added'); reset role;
select t.be(:A);
with d as (delete from care_circles where id=:K returning 1) select t.eq('can delete once cancelled',(select count(*) from d)::text,'1');
reset role;
select t.eq('nothing is left behind',(select (select count(*) from private.subscriptions)+(select count(*) from private.trials where circle_id=:K))::text,'0');
