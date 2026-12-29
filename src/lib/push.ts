// This device's side of dose reminders. Each function throws when something fails.
import { createClient } from "@/lib/supabase/client";
import { deviceTimeZone } from "@/lib/dates";

export type ReminderState = "on" | "off" | "blocked" | "install" | "unsupported";

const isAppleMobile = () =>
  /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription() {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function getReminderState(circleId: string): Promise<ReminderState> {
  // On an iPhone or iPad this only works once the site is on the Home Screen.
  if (!supported()) return isAppleMobile() ? "install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await currentSubscription();
  if (!subscription) return "off";
  const { data, error } = await createClient()
    .from("reminder_devices").select("id").eq("circle_id", circleId).eq("endpoint", subscription.endpoint).maybeSingle();
  if (error) throw error;
  return data ? "on" : "off";
}

export async function turnOnReminders(circleId: string): Promise<ReminderState | "not_ready"> {
  // Ask first: browsers only allow it straight after a tap.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";

  const supabase = createClient();
  const { data: key, error: keyError } = await supabase.rpc("get_push_key");
  if (keyError) throw keyError;
  if (!key) return "not_ready";

  await navigator.serviceWorker.register("/reminders-sw.js", { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = subscription.toJSON();
  const { error } = await supabase.rpc("save_reminder_device", {
    circle: circleId,
    device_endpoint: endpoint,
    device_p256dh: keys?.p256dh,
    device_auth: keys?.auth,
    device_time_zone: deviceTimeZone(),
  });
  if (error) throw error;
  return "on";
}

export async function turnOffReminders() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const { error } = await createClient().from("reminder_devices").delete().eq("endpoint", subscription.endpoint);
  if (error) throw error;
  await subscription.unsubscribe();
}
