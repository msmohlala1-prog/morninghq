import { createClient } from "@supabase/supabase-js";
import { generateVAPIDKeys, sendNotification, WebPushError } from "web-push";
import { reminderText, type Reminder } from "@/lib/reminders";

type Claim = { needs_keys?: boolean; public_key: string; private_key: string; reminders: Reminder[] };

/**
 * Called by the database's scheduled job with a one-time code. The database checks
 * the code and decides what is due, so this needs no secrets of its own.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const token = body?.token;
  if (typeof token !== "string") return new Response(null, { status: 400 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const claim = async () => {
    const { data, error } = await supabase.rpc("claim_reminders", { job_token: token });
    return error ? null : (data as Claim);
  };

  let job = await claim();
  if (job?.needs_keys) {
    const keys = generateVAPIDKeys();
    await supabase.rpc("set_push_keys", { job_token: token, new_public_key: keys.publicKey, new_private_key: keys.privateKey });
    job = await claim();
  }
  if (!job || job.needs_keys) return new Response(null, { status: 403 });

  const vapidDetails = { subject: "https://morninghq.vercel.app", publicKey: job.public_key, privateKey: job.private_key };
  const gone: string[] = [];
  let failed = 0;
  await Promise.all(job.reminders.map(async (r) => {
    try {
      await sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify({ ...reminderText(r), tag: r.circle_id }),
        // Not worth showing once the next dose may be due.
        { vapidDetails, TTL: 2 * 60 * 60, urgency: "high", timeout: 10_000 }
      );
    } catch (err) {
      const status = err instanceof WebPushError ? err.statusCode : 0;
      if (status === 404 || status === 410) gone.push(r.id);
      else {
        failed++;
        console.error("Reminder not sent, status", status);
      }
    }
  }));
  await supabase.rpc("finish_reminders", { job_token: token, gone });
  return Response.json({ sent: job.reminders.length - gone.length - failed, gone: gone.length, failed });
}
