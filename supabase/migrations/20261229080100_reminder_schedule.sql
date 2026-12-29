-- Checks for unrecorded doses every 10 minutes. Apply after /api/reminders is published.
-- To stop all reminders: select cron.unschedule('dose-reminders');
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('dose-reminders', '*/10 * * * *', $$select private.queue_reminders('https://morninghq.vercel.app')$$);
