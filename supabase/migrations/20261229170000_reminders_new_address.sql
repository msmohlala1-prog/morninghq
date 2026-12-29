-- The app moved to morninghq.app. Apply once that address opens the app.
-- Scheduling under the same name replaces the existing job.
select cron.schedule('dose-reminders', '*/10 * * * *', $$select private.queue_reminders('https://morninghq.app')$$);
